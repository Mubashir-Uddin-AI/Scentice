"""
Scentice Automated Test Suite
Tests backend logic: API endpoints, validation rules, PII encryption,
and security headers using FastAPI TestClient.

Run: python backend/test_suite.py
"""

import os
import sys
import unittest
from decimal import Decimal
from pathlib import Path

# Add backend directory to path
sys.path.insert(0, str(Path(__file__).parent))

try:
    from fastapi.testclient import TestClient
    import bleach
except ImportError:
    print("[ERROR] Testing dependencies missing. Please run: pip install fastapi uvicorn sqlalchemy pydantic cryptography slowapi python-dotenv bleach httpx")
    sys.exit(1)

# Import backend application components
from main import app
from database import SessionLocal, Base, engine
from models import Perfume, Order, OrderItem
from security import decrypt_pii, encrypt_pii


class ScenticeTestSuite(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        """Configure test database and initialize TestClient."""
        # Use an in-memory SQLite database for isolated testing
        os.environ["DATABASE_URL"] = "sqlite:///:memory:"
        os.environ["ENCRYPTION_KEY"] = "fS4J9_0hYV-8fS-1G_S4J9_0hYV-8fS-1G_S4J9_0hY="  # Valid Fernet key
        
        # Initialize client
        cls.client = TestClient(app)

    def setUp(self):
        """Re-create tables and seed data for each test."""
        Base.metadata.create_all(bind=engine)
        self.db = SessionLocal()
        self.seed_test_data()

    def tearDown(self):
        """Drop all tables after test."""
        self.db.close()
        Base.metadata.drop_all(bind=engine)

    def seed_test_data(self):
        """Seed a clean catalog for testing."""
        self.test_perfumes = [
            Perfume(
                id=1,
                name="Aura Oud",
                scent_group="Woody",
                intensity="Eau de Parfum",
                price_pkr=Decimal("3500.00"),
                top_note="Saffron",
                heart_note="Agarwood",
                base_note="Amber",
                image_url="/static/images/aura_oud.png"
            ),
            Perfume(
                id=2,
                name="Sassy",
                scent_group="Floral",
                intensity="Eau de Parfum",
                price_pkr=Decimal("2800.00"),
                top_note="Jasmine",
                heart_note="Tuberose",
                base_note="Vanilla",
                image_url="/static/images/sassy.png"
            )
        ]
        for p in self.test_perfumes:
            self.db.add(p)
        self.db.commit()

    # -----------------------------------------------------------------------
    # 1. API Catalog Tests
    # -----------------------------------------------------------------------

    def test_get_perfumes_catalog(self):
        """Test retrieving the full perfume catalog."""
        response = self.client.get("/api/perfumes")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(len(data), 2)
        self.assertEqual(data[0]["name"], "Aura Oud")
        self.assertEqual(data[1]["name"], "Sassy")

    def test_get_perfumes_filtered(self):
        """Test filtering the perfume catalog by scent group."""
        response = self.client.get("/api/perfumes?scent_group=Floral")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(len(data), 1)
        self.assertEqual(data[0]["name"], "Sassy")

    def test_get_provinces(self):
        """Test retrieving the Pakistani province-city list."""
        response = self.client.get("/api/provinces")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("Punjab", data)
        self.assertIn("Sindh", data)
        self.assertIn("Lahore", data["Punjab"])
        self.assertIn("Karachi", data["Sindh"])

    # -----------------------------------------------------------------------
    # 2. Checkout Validation Tests
    # -----------------------------------------------------------------------

    def test_successful_checkout_cod(self):
        """Test successful checkout using Cash on Delivery (COD)."""
        payload = {
            "customer_name": "Muhammad Ahmed",
            "phone": "03001234567",
            "province": "Sindh",
            "city": "Karachi",
            "address": "Apartment 4B, Phase 6, DHA",
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 2}]
        }
        response = self.client.post("/api/orders", json=payload)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("order_ref", data)
        self.assertEqual(data["status"], "Pending_Verify")
        self.assertEqual(data["total_payable"], 7200.00)  # (3500 * 2) + 200 shipping

    def test_successful_checkout_wallet_with_txid(self):
        """Test successful checkout using EasyPaisa with a transaction ID."""
        payload = {
            "customer_name": "Zainab Bibi",
            "phone": "03161744253",
            "province": "Punjab",
            "city": "Lahore",
            "address": "House 12, Street 3, Gulberg III",
            "payment_method": "EasyPaisa",
            "payment_txid": "TXN987654321",
            "items": [
                {"perfume_id": 1, "qty": 1},
                {"perfume_id": 2, "qty": 1}
            ]
        }
        response = self.client.post("/api/orders", json=payload)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("order_ref", data)
        self.assertEqual(data["total_payable"], 6500.00)  # 3500 + 2800 + 200 shipping

    def test_checkout_invalid_phone(self):
        """Test checkout failure with an invalid Pakistani phone number."""
        payload = {
            "customer_name": "Ali Khan",
            "phone": "04235123456",  # Landline starting with 042 (not mobile starting with 03)
            "province": "Punjab",
            "city": "Lahore",
            "address": "Model Town",
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 1}]
        }
        response = self.client.post("/api/orders", json=payload)
        self.assertEqual(response.status_code, 422)

    def test_checkout_missing_txid_for_wallet(self):
        """Test checkout failure when TxID is missing for EasyPaisa/JazzCash."""
        payload = {
            "customer_name": "Ali Khan",
            "phone": "03001234567",
            "province": "Punjab",
            "city": "Lahore",
            "address": "Model Town",
            "payment_method": "EasyPaisa",
            # missing payment_txid
            "items": [{"perfume_id": 1, "qty": 1}]
        }
        response = self.client.post("/api/orders", json=payload)
        self.assertEqual(response.status_code, 422)
        self.assertIn("Transaction ID is required", response.text)

    def test_checkout_invalid_province_city_combination(self):
        """Test checkout failure with mismatched province and city."""
        payload = {
            "customer_name": "Ali Khan",
            "phone": "03001234567",
            "province": "Sindh",
            "city": "Lahore",  # Lahore is in Punjab, not Sindh
            "address": "Model Town",
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 1}]
        }
        response = self.client.post("/api/orders", json=payload)
        self.assertEqual(response.status_code, 422)
        self.assertIn("Invalid city", response.text)

    def test_checkout_volume_cap_exceeded(self):
        """Test checkout failure when order quantity exceeds the 10-bottle volume cap."""
        payload = {
            "customer_name": "Scalper Bot",
            "phone": "03001234567",
            "province": "Punjab",
            "city": "Lahore",
            "address": "Model Town",
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 11}]  // Exceeds 10
        }
        response = self.client.post("/api/orders", json=payload)
        self.assertEqual(response.status_code, 422)
        self.assertIn("Maximum 10 bottles per order", response.text)

    # -----------------------------------------------------------------------
    # 3. Security, Encryption & Anti-Hack Tests
    # -----------------------------------------------------------------------

    def test_pii_encryption_in_database(self):
        """Test that sensitive customer PII is encrypted in database records."""
        payload = {
            "customer_name": "Secret Customer",
            "phone": "03001234567",
            "province": "Sindh",
            "city": "Karachi",
            "address": "Secret Safe House, Karachi",
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 1}]
        }
        response = self.client.post("/api/orders", json=payload)
        self.assertEqual(response.status_code, 200)
        ref_id = response.json()["order_ref"]

        # Directly query the database to verify raw table records
        db_order = self.db.query(Order).filter(Order.order_ref == ref_id).first()
        self.assertIsNotNone(db_order)
        
        # Phone and address must be ciphertext, not plaintext
        self.assertNotEqual(db_order.phone, "03001234567")
        self.assertNotEqual(db_order.address, "Secret Safe House, Karachi")
        self.assertTrue(db_order.phone.startswith("gAAAAA"))  # Standard Fernet prefix
        
        # Verify they can be decrypted back to plaintext
        self.assertEqual(decrypt_pii(db_order.phone), "03001234567")
        self.assertEqual(decrypt_pii(db_order.address), "Secret Safe House, Karachi")

    def test_xss_input_sanitization(self):
        """Test that HTML/JS script injections are stripped from string fields."""
        payload = {
            "customer_name": "<script>alert('Hacked')</script>Legit Name",
            "phone": "03001234567",
            "province": "Punjab",
            "city": "Lahore",
            "address": "Flat 3, <b>Green Apartments</b> <iframe src='malicious.site'></iframe>",
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 1}]
        }
        response = self.client.post("/api/orders", json=payload)
        self.assertEqual(response.status_code, 200)
        ref_id = response.json()["order_ref"]

        db_order = self.db.query(Order).filter(Order.order_ref == ref_id).first()
        self.assertIsNotNone(db_order)
        
        # Script tag and iframe must be stripped entirely
        decrypted_address = decrypt_pii(db_order.address)
        self.assertNotIn("<script>", db_order.customer_name)
        self.assertNotIn("<iframe>", decrypted_address)
        self.assertNotIn("<b>", decrypted_address)
        self.assertEqual(db_order.customer_name, "Legit Name")
        self.assertEqual(decrypted_address, "Flat 3, Green Apartments")

    def test_security_headers(self):
        """Test that security headers are correctly appended to responses."""
        response = self.client.get("/api/perfumes")
        self.assertEqual(response.status_code, 200)
        
        headers = response.headers
        self.assertEqual(headers.get("X-Frame-Options"), "DENY")
        self.assertEqual(headers.get("X-Content-Type-Options"), "nosniff")
        self.assertIn("Strict-Transport-Security", headers)
        self.assertIn("Content-Security-Policy", headers)
        self.assertEqual(headers.get("Server"), "Scentice")


if __name__ == "__main__":
    unittest.main()
