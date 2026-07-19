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

# Set environment variables for isolated testing before importing database components
os.environ["DATABASE_URL"] = "sqlite:///./scentice_test.db"
os.environ["ENCRYPTION_KEY"] = "fS4J9_0hYV-8fS-1G_S4J9_0hYV-8fS-1G_S4J9_0hY="
os.environ["SCENTICE_ENV"] = "testing"

# Add backend directory to path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent / "backend"))

try:
    from fastapi.testclient import TestClient
    import bleach
except ImportError:
    print("[ERROR] Testing dependencies missing. Please run: pip install fastapi uvicorn sqlalchemy pydantic cryptography slowapi python-dotenv bleach httpx")
    sys.exit(1)

# Import backend application components
from main import app
from database import SessionLocal, Base, engine
from models import Perfume, Order, OrderItem, Page, ComponentRegistry, PageComponent, NavigationLink, DesignToken
import json
from security import decrypt_pii, encrypt_pii


class ScenticeTestSuite(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)
        engine.dispose()
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)

    @classmethod
    def tearDownClass(cls):
        import os
        Base.metadata.drop_all(bind=engine)
        engine.dispose()
        if os.path.exists("scentice_test.db"):
            try:
                os.remove("scentice_test.db")
            except Exception:
                pass

    def setUp(self):
        self.db = SessionLocal()
        self.db.query(OrderItem).delete()
        self.db.query(Order).delete()
        self.db.query(Perfume).delete()
        self.db.query(PageComponent).delete()
        self.db.query(Page).delete()
        self.db.query(ComponentRegistry).delete()
        self.db.query(NavigationLink).delete()
        self.db.query(DesignToken).delete()
        self.db.commit()
        self.seed_test_data()

    def tearDown(self):
        self.db.close()

    def seed_test_data(self):
        """Seed a clean catalog and CMS configuration for testing."""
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
            
        # Seed Component Registry
        self.hero_reg = ComponentRegistry(
            name="HERO",
            description="Hero section",
            schema_json='{"type": "object", "properties": {"title": {"type": "string"}}}'
        )
        self.grid_reg = ComponentRegistry(
            name="GRID",
            description="Grid section",
            schema_json='{"type": "object", "properties": {"title": {"type": "string"}}}'
        )
        self.banner_reg = ComponentRegistry(
            name="BANNER",
            description="Banner section",
            schema_json='{"type": "object", "properties": {"image_url": {"type": "string"}}}'
        )
        self.db.add(self.hero_reg)
        self.db.add(self.grid_reg)
        self.db.add(self.banner_reg)
        
        # Seed Design Tokens
        self.db.add(DesignToken(token_group="colors", token_key="background_color", token_value="#FAF8F5"))
        self.db.add(DesignToken(token_group="dimensions", token_key="border_radius", token_value="8px"))
        
        # Seed Navigation Links
        self.db.add(NavigationLink(label="Home", url="/", menu_type="header", sort_order=1))
        self.db.add(NavigationLink(label="About", url="/about", menu_type="header", sort_order=2))
        
        # Seed a default Page
        self.default_page = Page(
            route="/",
            title="Home Page",
            seo_description="Premium Luxury Fragrances",
            seo_keywords="perfume, luxury"
        )
        self.db.add(self.default_page)
        self.db.flush()
        
        # Seed a Page Component
        self.db.add(PageComponent(
            page_id=self.default_page.id,
            component_id=self.hero_reg.id,
            sort_order=1,
            content_json='{"title": "Aura Oud", "subtitle": "Warm amber & rich sandalwood", "image_url": "/static/images/aura_oud.png"}'
        ))
        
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
             "items": [{"perfume_id": 1, "qty": 1}]
        }
        response = self.client.post("/api/orders", json=payload)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("order_ref", data)
        self.assertEqual(data["status"], "Pending_Verify")
        self.assertEqual(data["total_payable"], 3700.00)  # 3500 + 200 shipping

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
                {"perfume_id": 2, "qty": 1}
            ]
        }
        response = self.client.post("/api/orders", json=payload)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("order_ref", data)
        self.assertEqual(data["total_payable"], 3000.00)  # 2800 + 200 shipping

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
            "items": [{"perfume_id": 1, "qty": 6}, {"perfume_id": 2, "qty": 5}]  # Exceeds 10 (total 11)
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

    def test_get_shipping_info(self):
        """Test retrieving the shipping configuration (shipping fee and threshold)."""
        response = self.client.get("/api/shipping-info")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertEqual(data.get("shipping_fee"), 200.0)
        self.assertEqual(data.get("free_shipping_threshold"), 5000.0)
        self.assertEqual(data.get("currency"), "PKR")

    def test_verify_order_status(self):
        """Test verifying order status using a valid generated reference."""
        # First, place a checkout
        payload = {
            "customer_name": "Muhammad Ahmed",
            "phone": "03001234567",
            "province": "Sindh",
            "city": "Karachi",
            "address": "Apartment 4B, Phase 6, DHA",
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 1}]
        }
        checkout_response = self.client.post("/api/orders", json=payload)
        self.assertEqual(checkout_response.status_code, 200)
        checkout_data = checkout_response.json()
        order_ref = checkout_data["order_ref"]

        # Now, verify this order reference
        verify_response = self.client.get(f"/api/orders/verify/{order_ref}")
        self.assertEqual(verify_response.status_code, 200)
        verify_data = verify_response.json()
        self.assertEqual(verify_data["order_ref"], order_ref)
        self.assertEqual(verify_data["status"], "Pending_Verify")
        self.assertEqual(verify_data["payment_method"], "COD")
        self.assertEqual(verify_data["total_payable"], 3700.00)
        self.assertEqual(verify_data["items_count"], 1)

        # Try verifying a non-existent reference
        invalid_response = self.client.get("/api/orders/verify/INVALID-REF-999")
        self.assertEqual(invalid_response.status_code, 404)
        self.assertIn("Order not found", invalid_response.json()["detail"])

    def test_request_body_size_limit_exceeded(self):
        """Test that sending a request body exceeding 1 MB triggers 413 Entity Too Large."""
        # 1.1 MB of junk data
        large_junk = "X" * (1100 * 1024)
        response = self.client.post("/api/orders", content=large_junk)
        self.assertEqual(response.status_code, 413)
        self.assertIn("Request body too large", response.json()["detail"])

    def test_get_cms_components_registry(self):
        """Test retrieving all registered components and their schemas."""
        response = self.client.get("/api/cms/components")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        
        # Verify default seeded components are present
        names = [comp["name"] for comp in data]
        self.assertIn("HERO", names)
        self.assertIn("GRID", names)
        self.assertIn("BANNER", names)
        
        # Verify schema structure
        hero_comp = next(comp for comp in data if comp["name"] == "HERO")
        self.assertIn("schema", hero_comp)
        self.assertEqual(hero_comp["schema"]["type"], "object")

    def test_get_layout_success(self):
        """Test retrieving layout successfully for an existing route."""
        response = self.client.get("/api/layout?route=/")
        self.assertEqual(response.status_code, 200)
        data = response.json()
        
        # Verify page details
        self.assertEqual(data["page"]["route"], "/")
        self.assertEqual(data["page"]["title"], "Home Page")
        self.assertEqual(data["page"]["seo_description"], "Premium Luxury Fragrances")
        self.assertEqual(data["page"]["seo_keywords"], "perfume, luxury")
        
        # Verify components list structure and sorting
        self.assertEqual(len(data["components"]), 1)
        comp = data["components"][0]
        self.assertEqual(comp["name"], "HERO")
        self.assertEqual(comp["sort_order"], 1)
        self.assertEqual(comp["content"]["title"], "Aura Oud")
        
        # Verify navigation structure
        self.assertEqual(len(data["navigation"]), 2)
        self.assertEqual(data["navigation"][0]["label"], "Home")
        self.assertEqual(data["navigation"][0]["url"], "/")
        
        # Verify design tokens
        self.assertEqual(data["design_tokens"]["background_color"], "#FAF8F5")
        self.assertEqual(data["design_tokens"]["border_radius"], "8px")

    def test_get_layout_not_found(self):
        """Test that retrieving layout for a non-existent route returns 404."""
        response = self.client.get("/api/layout?route=/non-existent")
        self.assertEqual(response.status_code, 404)
        self.assertIn("Page not found", response.json()["detail"])

    def test_post_layout_create_and_update(self):
        """Test creating and updating layout transactionally via POST/PUT."""
        payload = {
            "route": "/test-route",
            "page": {
                "title": "Test Page",
                "seo_description": "Test SEO Desc",
                "seo_keywords": "test, page",
                "is_published": True
            },
            "components": [
                {
                    "name": "HERO",
                    "sort_order": 5,
                    "content": {
                        "title": "Welcome to Test Page",
                        "image_url": "/test.png"
                    },
                    "is_active": True
                }
            ]
        }
        
        # 1. Create via POST
        response = self.client.post("/api/layout", json=payload)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["status"], "success")
        
        # Verify database changes
        db_page = self.db.query(Page).filter(Page.route == "/test-route").first()
        self.assertIsNotNone(db_page)
        self.assertEqual(db_page.title, "Test Page")
        self.assertEqual(len(db_page.components), 1)
        self.assertEqual(db_page.components[0].component.name, "HERO")
        
        # 2. Update via PUT
        payload["page"]["title"] = "Updated Test Page"
        payload["components"][0]["content"]["title"] = "Updated Welcome"
        response = self.client.put("/api/layout", json=payload)
        self.assertEqual(response.status_code, 200)
        
        # Verify update in database
        self.db.expire_all()
        db_page = self.db.query(Page).filter(Page.route == "/test-route").first()
        self.assertEqual(db_page.title, "Updated Test Page")
        self.assertEqual(json.loads(db_page.components[0].content_json)["title"], "Updated Welcome")

    def test_layout_transaction_rollback_on_error(self):
        """Test that layout updates are fully rolled back if an invalid component is present."""
        # Setup starting state for /rollback-route
        start_page = Page(route="/rollback-route", title="Initial Title")
        self.db.add(start_page)
        self.db.commit()
        
        payload = {
            "route": "/rollback-route",
            "page": {
                "title": "Hacked Title That Should Not Persist",
                "is_published": True
            },
            "components": [
                {
                    "name": "HERO",
                    "sort_order": 1,
                    "content": {"title": "Valid Hero"}
                },
                {
                    "name": "MALICIOUS_NON_EXISTENT",
                    "sort_order": 2,
                    "content": {"hax": "true"}
                }
            ]
        }
        
        # Post payload with invalid component
        response = self.client.post("/api/layout", json=payload)
        self.assertEqual(response.status_code, 400)
        self.assertIn("not registered", response.json()["detail"])
        
        # Verify page title was NOT updated (transaction rolled back)
        self.db.expire_all()
        db_page = self.db.query(Page).filter(Page.route == "/rollback-route").first()
        self.assertEqual(db_page.title, "Initial Title")
        self.assertEqual(len(db_page.components), 0)

    def test_layout_xss_sanitization(self):
        """Test that component payloads are sanitized of script and iframe elements."""
        payload = {
            "route": "/xss-test",
            "page": {
                "title": "XSS Test Page",
                "is_published": True
            },
            "components": [
                {
                    "name": "HERO",
                    "sort_order": 1,
                    "content": {
                        "title": "<script>alert('xss')</script>Safe Title",
                        "subtitle": "Safe Subtitle <iframe src='http://evil.com'></iframe>",
                        "image_url": "normal.png"
                    }
                }
            ]
        }
        
        response = self.client.post("/api/layout", json=payload)
        self.assertEqual(response.status_code, 200)
        
        # Retrieve layout and verify script/iframe are stripped
        self.db.expire_all()
        db_page = self.db.query(Page).filter(Page.route == "/xss-test").first()
        self.assertIsNotNone(db_page)
        
        comp_content = json.loads(db_page.components[0].content_json)
        self.assertEqual(comp_content["title"], "Safe Title")
        self.assertEqual(comp_content["subtitle"], "Safe Subtitle")


if __name__ == "__main__":
    unittest.main()
