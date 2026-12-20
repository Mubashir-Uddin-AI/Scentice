"""
Scentice Automated Test Suite
Tests backend logic: API endpoints, validation rules, PII encryption,
and security headers using FastAPI TestClient.

Run: python backend/test_suite.py
"""

import os
import sys
import json
import sqlite3
import subprocess
import tempfile
import unittest
from decimal import Decimal
from pathlib import Path
from unittest.mock import patch

# Add backend directory to path
BACKEND_DIR = Path(__file__).resolve().parent.parent.parent / "backend"
sys.path.insert(0, str(BACKEND_DIR))

# Set environment variables for isolated testing before importing backend components
TEST_ENCRYPTION_KEY = "fS4J9_0hYV-8fS-1G_S4J9_0hYV-8fS-1G_S4J9_0hY="
TEST_ADMIN_SECRET_KEY = "test-admin-secret-key-for-scentice-integration-tests-1234567890"
TEST_ADMIN_USERNAME = "admin"
TEST_ADMIN_PASSWORD = "TestAdminPassword123!"

os.environ["DATABASE_URL"] = "sqlite:///./scentice_test.db"
os.environ["ENCRYPTION_KEY"] = TEST_ENCRYPTION_KEY
os.environ["SCENTICE_ENV"] = "testing"
os.environ["ADMIN_SECRET_KEY"] = TEST_ADMIN_SECRET_KEY
os.environ["ADMIN_USERNAME"] = TEST_ADMIN_USERNAME

try:
    from fastapi.testclient import TestClient
    import nh3
    from sqlalchemy.exc import IntegrityError
except ImportError:
    print("[ERROR] Testing dependencies missing. Please run: pip install -r requirements.txt httpx")
    sys.exit(1)

from security import decrypt_pii, encrypt_pii, hash_password

os.environ["ADMIN_PASSWORD_HASH"] = hash_password(TEST_ADMIN_PASSWORD)

# Import backend application components
import main as main_module
from main import app
from database import SessionLocal, Base, engine
from models import (
    Perfume, Collection, Review, Order, OrderItem, Coupon, ContactMessage,
    Page, ComponentRegistry, PageComponent, NavigationLink, DesignToken, PageContent
)
import routes.admin as admin_routes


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
        if getattr(cls, "client", None):
            try:
                cls.client.close()
            except Exception:
                pass
        Base.metadata.drop_all(bind=engine)
        engine.dispose()
        if os.path.exists("scentice_test.db"):
            try:
                os.remove("scentice_test.db")
            except Exception:
                pass

    def setUp(self):
        self.client.cookies.clear()
        admin_routes.reset_login_lockout()
        self.db = SessionLocal()
        self.db.query(ContactMessage).delete()
        self.db.query(Review).delete()
        self.db.query(OrderItem).delete()
        self.db.query(Order).delete()
        self.db.query(Perfume).delete()
        self.db.query(Collection).delete()
        self.db.query(Coupon).delete()
        self.db.query(PageComponent).delete()
        self.db.query(Page).delete()
        self.db.query(ComponentRegistry).delete()
        self.db.query(NavigationLink).delete()
        self.db.query(DesignToken).delete()
        self.db.query(PageContent).delete()
        self.db.commit()
        self.seed_test_data()

    def login_as_admin(self):
        """Authenticate via POST /api/admin/login so TestClient holds the HttpOnly session cookie."""
        res = self.client.post(
            "/api/admin/login",
            json={"username": TEST_ADMIN_USERNAME, "password": TEST_ADMIN_PASSWORD},
        )
        self.assertEqual(res.status_code, 200)
        return res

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

    def test_successful_checkout_cod_lahore(self):
        """Test successful COD checkout for Lahore."""
        payload = {
            "customer_name": "Zainab Bibi",
            "phone": "03161744253",
            "province": "Punjab",
            "city": "Lahore",
            "address": "House 12, Street 3, Gulberg III",
            "payment_method": "COD",
            "items": [
                {"perfume_id": 2, "qty": 1}
            ]
        }
        response = self.client.post("/api/orders", json=payload)
        self.assertEqual(response.status_code, 200)
        data = response.json()
        self.assertIn("order_ref", data)
        self.assertEqual(data["payment_method"], "COD")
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

    def test_checkout_rejects_removed_wallet_methods(self):
        """Test checkout failure for removed IBFT, EasyPaisa, and JazzCash payment methods."""
        for method in ("IBFT", "EasyPaisa", "JazzCash"):
            payload = {
                "customer_name": "Ali Khan",
                "phone": "03001234567",
                "province": "Punjab",
                "city": "Lahore",
                "address": "Model Town",
                "payment_method": method,
                "payment_txid": "TXN123456",
                "items": [{"perfume_id": 1, "qty": 1}]
            }
            response = self.client.post("/api/orders", json=payload)
            self.assertEqual(response.status_code, 422)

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
        """Test that security headers are appended and HSTS is gated on production."""
        response = self.client.get("/api/perfumes")
        self.assertEqual(response.status_code, 200)
        
        headers = response.headers
        self.assertEqual(headers.get("X-Frame-Options"), "DENY")
        self.assertEqual(headers.get("X-Content-Type-Options"), "nosniff")
        self.assertNotIn("Strict-Transport-Security", headers)
        self.assertIn("Content-Security-Policy", headers)
        self.assertEqual(headers.get("Server"), "Scentice")

    def test_security_headers_hsts_in_production(self):
        """Test that Strict-Transport-Security is included when IS_PRODUCTION is True."""
        with patch.object(main_module, "IS_PRODUCTION", True):
            response = self.client.get("/api/perfumes")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(
            response.headers.get("Strict-Transport-Security"),
            "max-age=31536000; includeSubDomains; preload",
        )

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
        """Test retrieving all registered components and their schemas requires admin auth."""
        unauth_response = self.client.get("/api/cms/components")
        self.assertEqual(unauth_response.status_code, 401)

        self.login_as_admin()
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

    def test_post_and_put_layout_require_admin_auth(self):
        """POST/PUT /api/layout must return 401 without admin cookie while GET endpoints remain public."""
        payload = {
            "route": "/unauth-route",
            "page": {"title": "Unauthorized", "is_published": True},
            "components": [],
        }

        res_post = self.client.post("/api/layout", json=payload)
        self.assertEqual(res_post.status_code, 401)

        res_put = self.client.put("/api/layout", json=payload)
        self.assertEqual(res_put.status_code, 401)

        # Bearer header without cookie must also be rejected
        forged_token = admin_routes.generate_token(TEST_ADMIN_USERNAME)
        res_bearer = self.client.post(
            "/api/layout",
            json=payload,
            headers={"Authorization": f"Bearer {forged_token}"},
        )
        self.assertEqual(res_bearer.status_code, 401)

        # Public GET layout remains accessible while admin-only component registry requires auth
        self.assertEqual(self.client.get("/api/layout?route=/").status_code, 200)
        self.assertEqual(self.client.get("/api/cms/components").status_code, 401)

    def test_post_layout_create_and_update(self):
        """Test creating and updating layout transactionally via POST/PUT with admin cookie."""
        self.login_as_admin()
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
        self.login_as_admin()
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
        self.login_as_admin()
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

    # -----------------------------------------------------------------------
    # 4. HttpOnly Cookie Admin Auth Tests
    # -----------------------------------------------------------------------

    def test_admin_login_cookie_attributes_and_no_token_in_body(self):
        """POST /api/admin/login sets HttpOnly, SameSite=Lax cookie and omits raw token from JSON."""
        bad_res = self.client.post(
            "/api/admin/login",
            json={"username": TEST_ADMIN_USERNAME, "password": "WrongPassword!"},
        )
        self.assertEqual(bad_res.status_code, 401)

        with patch.object(admin_routes, "IS_PRODUCTION", False):
            res = self.client.post(
                "/api/admin/login",
                json={"username": TEST_ADMIN_USERNAME, "password": TEST_ADMIN_PASSWORD},
            )
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["username"], TEST_ADMIN_USERNAME)
        self.assertNotIn("token", data)

        set_cookie = res.headers.get("set-cookie", "")
        set_cookie_lower = set_cookie.lower()
        self.assertIn(f"{admin_routes.ADMIN_COOKIE_NAME}=", set_cookie)
        self.assertIn("httponly", set_cookie_lower)
        self.assertIn("samesite=lax", set_cookie_lower)
        self.assertIn("path=/api", set_cookie_lower)
        self.assertNotIn("secure", set_cookie_lower)

    def test_admin_login_sets_secure_cookie_in_production(self):
        """POST /api/admin/login sets Secure flag when SCENTICE_ENV=production."""
        with patch.object(admin_routes, "IS_PRODUCTION", True):
            res = self.client.post(
                "/api/admin/login",
                json={"username": TEST_ADMIN_USERNAME, "password": TEST_ADMIN_PASSWORD},
            )
        self.assertEqual(res.status_code, 200)
        set_cookie_lower = res.headers.get("set-cookie", "").lower()
        self.assertIn(f"{admin_routes.ADMIN_COOKIE_NAME}=", set_cookie_lower)
        self.assertIn("httponly", set_cookie_lower)
        self.assertIn("samesite=lax", set_cookie_lower)
        self.assertIn("path=/api", set_cookie_lower)
        self.assertIn("secure", set_cookie_lower)

    def test_admin_me_verify_and_logout_lifecycle(self):
        """GET /api/admin/me and POST /api/admin/logout manage cookie session cleanly."""
        # Unauthenticated
        self.assertEqual(self.client.get("/api/admin/me").status_code, 401)
        self.assertEqual(self.client.get("/api/admin/verify").status_code, 401)

        # Bearer token without cookie must be rejected
        token = admin_routes.generate_token(TEST_ADMIN_USERNAME)
        self.assertEqual(
            self.client.get("/api/admin/me", headers={"Authorization": f"Bearer {token}"}).status_code,
            401,
        )

        # Login sets cookie
        self.login_as_admin()
        me_res = self.client.get("/api/admin/me")
        self.assertEqual(me_res.status_code, 200)
        me_data = me_res.json()
        self.assertTrue(me_data["authenticated"])
        self.assertEqual(me_data["username"], TEST_ADMIN_USERNAME)
        self.assertIsInstance(me_data["expires_at"], int)

        verify_res = self.client.get("/api/admin/verify")
        self.assertEqual(verify_res.status_code, 200)
        self.assertEqual(verify_res.json(), {"status": "authorized"})

        # Logout clears cookie and invalidates subsequent requests
        logout_res = self.client.post("/api/admin/logout")
        self.assertEqual(logout_res.status_code, 200)
        self.assertEqual(logout_res.json()["message"], "Logged out successfully")
        set_cookie_lower = logout_res.headers.get("set-cookie", "").lower()
        self.assertIn(f"{admin_routes.ADMIN_COOKIE_NAME}=", set_cookie_lower)
        self.assertIn("path=/api", set_cookie_lower)
        self.assertIn("max-age=0", set_cookie_lower)

        self.assertEqual(self.client.get("/api/admin/me").status_code, 401)
        self.assertEqual(
            self.client.post(
                "/api/layout",
                json={"route": "/after-logout", "page": {"title": "No"}, "components": []},
            ).status_code,
            401,
        )

    # -----------------------------------------------------------------------
    # 5. Order Stock Deduction, Aggregation & Transaction Rollback Tests
    # -----------------------------------------------------------------------

    def test_order_deducts_stock_quantity(self):
        """Successful POST /api/orders deducts ordered quantity from perfume stock."""
        payload = {
            "customer_name": "Stock Buyer",
            "phone": "03001234567",
            "province": "Punjab",
            "city": "Lahore",
            "address": "House 1, Gulberg",
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 3}],
        }
        res = self.client.post("/api/orders", json=payload)
        self.assertEqual(res.status_code, 200)

        self.db.expire_all()
        perfume = self.db.query(Perfume).filter(Perfume.id == 1).first()
        self.assertEqual(perfume.stock_quantity, 47)

    def test_order_duplicate_perfume_id_aggregation_and_stock_check(self):
        """Duplicate perfume_id items are aggregated for stock validation and deduction."""
        perfume = self.db.query(Perfume).filter(Perfume.id == 1).first()
        perfume.stock_quantity = 4
        self.db.commit()

        # 3 + 3 = 6 > 4 available -> must fail with 422 and leave stock unchanged
        over_payload = {
            "customer_name": "Duplicate Split Buyer",
            "phone": "03001234567",
            "province": "Sindh",
            "city": "Karachi",
            "address": "DHA Phase 6",
            "payment_method": "COD",
            "items": [
                {"perfume_id": 1, "qty": 3},
                {"perfume_id": 1, "qty": 3},
            ],
        }
        res_fail = self.client.post("/api/orders", json=over_payload)
        self.assertEqual(res_fail.status_code, 422)
        self.assertIn("insufficient quantity", res_fail.json()["detail"])

        self.db.expire_all()
        self.assertEqual(self.db.query(Perfume).filter(Perfume.id == 1).first().stock_quantity, 4)
        self.assertEqual(self.db.query(Order).count(), 0)

        # 2 + 2 = 4 <= 4 available -> must succeed and leave stock at 0
        ok_payload = dict(over_payload)
        ok_payload["items"] = [
            {"perfume_id": 1, "qty": 2},
            {"perfume_id": 1, "qty": 2},
        ]
        res_ok = self.client.post("/api/orders", json=ok_payload)
        self.assertEqual(res_ok.status_code, 200)
        self.assertEqual(res_ok.json()["total_payable"], 14000.00)  # 4 * 3500, free shipping

        self.db.expire_all()
        self.assertEqual(self.db.query(Perfume).filter(Perfume.id == 1).first().stock_quantity, 0)

    def test_order_insufficient_stock_multi_item_rollback(self):
        """If a later item has insufficient stock, earlier item stock deduction is rolled back."""
        p1 = self.db.query(Perfume).filter(Perfume.id == 1).first()
        p2 = self.db.query(Perfume).filter(Perfume.id == 2).first()
        p1.stock_quantity = 10
        p2.stock_quantity = 1
        coupon = Coupon(
            code="ROLLBACK10",
            discount_type="percentage",
            discount_value=Decimal("10.00"),
            min_order_amount=Decimal("0"),
            max_uses=1,
            current_uses=0,
            is_active=True,
        )
        self.db.add(coupon)
        self.db.commit()

        payload = {
            "customer_name": "Rollback Customer",
            "phone": "03001234567",
            "province": "Punjab",
            "city": "Lahore",
            "address": "Model Town",
            "payment_method": "COD",
            "discount_code": "ROLLBACK10",
            "items": [
                {"perfume_id": 1, "qty": 2},
                {"perfume_id": 2, "qty": 5},
            ],
        }
        res = self.client.post("/api/orders", json=payload)
        self.assertEqual(res.status_code, 422)

        self.db.expire_all()
        self.assertEqual(self.db.query(Perfume).filter(Perfume.id == 1).first().stock_quantity, 10)
        self.assertEqual(self.db.query(Perfume).filter(Perfume.id == 2).first().stock_quantity, 1)
        self.assertEqual(self.db.query(Coupon).filter(Coupon.code == "ROLLBACK10").first().current_uses, 0)
        self.assertEqual(self.db.query(Order).count(), 0)
        self.assertEqual(self.db.query(OrderItem).count(), 0)

    def test_perfume_negative_stock_check_constraint(self):
        """Database CheckConstraint rejects negative Perfume.stock_quantity."""
        perfume = self.db.query(Perfume).filter(Perfume.id == 1).first()
        perfume.stock_quantity = -1
        with self.assertRaises(IntegrityError):
            self.db.commit()
        self.db.rollback()

    # -----------------------------------------------------------------------
    # 6. Alembic Migration & Idempotent Seed Tests
    # -----------------------------------------------------------------------

    def test_alembic_upgrade_head_and_idempotent_seed(self):
        """alembic upgrade head creates all tables and repeated seed_database() preserves existing rows."""
        with tempfile.TemporaryDirectory() as tmpdir:
            tmp_db = Path(tmpdir) / "alembic_seed_test.db"
            db_url = f"sqlite:///{tmp_db.as_posix()}"

            env = os.environ.copy()
            env["DATABASE_URL"] = db_url
            env["SCENTICE_ENV"] = "development"
            env["PYTHONPATH"] = str(BACKEND_DIR)

            upgrade_res = subprocess.run(
                [sys.executable, "-m", "alembic", "upgrade", "head"],
                cwd=str(BACKEND_DIR),
                env=env,
                capture_output=True,
                text=True,
            )
            self.assertEqual(
                upgrade_res.returncode,
                0,
                f"alembic upgrade head failed: {upgrade_res.stderr}\n{upgrade_res.stdout}",
            )

            conn = sqlite3.connect(str(tmp_db))
            tables = {
                row[0]
                for row in conn.execute(
                    "SELECT name FROM sqlite_master WHERE type='table'"
                ).fetchall()
            }
            version = conn.execute("SELECT version_num FROM alembic_version").fetchone()[0]
            conn.close()

            expected_tables = {
                "collections", "perfumes", "reviews", "page_contents",
                "orders", "order_items", "coupons", "contact_messages", "pages",
                "components_registry", "page_components", "navigation_links",
                "design_tokens", "alembic_version",
            }
            self.assertTrue(expected_tables.issubset(tables), f"Missing tables: {expected_tables - tables}")
            self.assertEqual(version, "0003_order_dedup_and_contact_messages")

            conn2 = sqlite3.connect(str(tmp_db))
            perfume_cols = {row[1] for row in conn2.execute("PRAGMA table_info(perfumes)").fetchall()}
            order_cols = {row[1] for row in conn2.execute("PRAGMA table_info(orders)").fetchall()}
            order_indexes = {row[1] for row in conn2.execute("PRAGMA index_list(orders)").fetchall()}
            conn2.close()
            self.assertIn("description", perfume_cols)
            self.assertIn("phone_hash", order_cols)
            self.assertIn("order_fingerprint", order_cols)
            self.assertIn("ix_orders_phone_hash", order_indexes)
            self.assertIn("ix_orders_order_fingerprint", order_indexes)

            # Run seed_database() twice and verify non-destructive idempotency
            seed_script = (
                "from seed import seed_database\n"
                "from database import SessionLocal\n"
                "from models import Perfume, Page\n"
                "seed_database()\n"
                "db = SessionLocal()\n"
                "aura = db.query(Perfume).filter(Perfume.name == 'Aura Oud').first()\n"
                "assert aura is not None and aura.description\n"
                "assert db.query(Perfume).filter(Perfume.name == 'Millions').first() is not None\n"
                "aura.stock_quantity = 17\n"
                "db.add(Page(route='/custom-preserved', title='Custom Preserved'))\n"
                "db.commit()\n"
                "db.close()\n"
                "seed_database()\n"
                "db = SessionLocal()\n"
                "assert db.query(Perfume).count() == 8\n"
                "assert db.query(Perfume).filter(Perfume.name == 'Aura Oud').first().stock_quantity == 17\n"
                "assert db.query(Page).filter(Page.route == '/custom-preserved').first() is not None\n"
                "db.close()\n"
                "print('SEED_IDEMPOTENT_OK')\n"
            )
            seed_res = subprocess.run(
                [sys.executable, "-c", seed_script],
                cwd=str(BACKEND_DIR),
                env=env,
                capture_output=True,
                text=True,
            )
            self.assertEqual(
                seed_res.returncode,
                0,
                f"Idempotent seed check failed: {seed_res.stderr}\n{seed_res.stdout}",
            )
            self.assertIn("SEED_IDEMPOTENT_OK", seed_res.stdout)

    def test_database_production_guard_rejects_sqlite(self):
        """SCENTICE_ENV=production must fail fast if DATABASE_URL is missing or SQLite."""
        for bad_url in ("", "sqlite:///./prod.db"):
            env = os.environ.copy()
            env["SCENTICE_ENV"] = "production"
            env["DATABASE_URL"] = bad_url
            res = subprocess.run(
                [sys.executable, "-c", "import database"],
                cwd=str(BACKEND_DIR),
                env=env,
                capture_output=True,
                text=True,
            )
            self.assertNotEqual(res.returncode, 0)
            self.assertIn("SQLite is not supported in production", res.stderr)

    # -----------------------------------------------------------------------
    # 7. Pre-Launch Security Remediation Tests
    # -----------------------------------------------------------------------

    def test_admin_login_rate_limit_5_per_minute(self):
        """POST /api/admin/login enforces a 5/minute per-IP rate limit."""
        import security as security_module

        prev_enabled = security_module.limiter.enabled
        security_module.limiter.enabled = True
        try:
            security_module.limiter.reset()
            for attempt in range(5):
                res = self.client.post(
                    "/api/admin/login",
                    json={"username": TEST_ADMIN_USERNAME, "password": "WrongPassword!"},
                )
                self.assertEqual(res.status_code, 401, f"Expected 401 on attempt {attempt + 1}")
            blocked = self.client.post(
                "/api/admin/login",
                json={"username": TEST_ADMIN_USERNAME, "password": "WrongPassword!"},
            )
            self.assertEqual(blocked.status_code, 429)
        finally:
            security_module.limiter.reset()
            security_module.limiter.enabled = prev_enabled

    def test_admin_login_password_max_length_rejected(self):
        """POST /api/admin/login rejects passwords exceeding 128 chars with 422."""
        res = self.client.post(
            "/api/admin/login",
            json={"username": TEST_ADMIN_USERNAME, "password": "A" * 129},
        )
        self.assertEqual(res.status_code, 422)

    def test_order_cancel_restores_stock_without_double_restore(self):
        """Cancelling an order restores stock once, reopening re-deducts stock, re-cancelling restores."""
        create_res = self.client.post(
            "/api/orders",
            json={
                "customer_name": "Cancel Test",
                "phone": "03001234567",
                "province": "Punjab",
                "city": "Lahore",
                "address": "House 5, DHA Phase 2",
                "payment_method": "COD",
                "items": [{"perfume_id": 1, "qty": 3}],
            },
        )
        self.assertEqual(create_res.status_code, 200)
        order_ref = create_res.json()["order_ref"]
        db_order = self.db.query(Order).filter(Order.order_ref == order_ref).first()
        self.assertIsNotNone(db_order)
        order_id = db_order.id

        self.db.expire_all()
        self.assertEqual(self.db.query(Perfume).filter(Perfume.id == 1).first().stock_quantity, 47)

        self.login_as_admin()

        # First cancel -> restores 3 (47 -> 50)
        res1 = self.client.put(f"/api/admin/orders/{order_id}/status", json={"status": "Cancelled"})
        self.assertEqual(res1.status_code, 200)
        self.db.expire_all()
        self.assertEqual(self.db.query(Perfume).filter(Perfume.id == 1).first().stock_quantity, 50)

        # Second cancel -> idempotent, must NOT double-restore
        res2 = self.client.put(f"/api/admin/orders/{order_id}/status", json={"status": "Cancelled"})
        self.assertEqual(res2.status_code, 200)
        self.db.expire_all()
        self.assertEqual(self.db.query(Perfume).filter(Perfume.id == 1).first().stock_quantity, 50)

        # Reopen to Verified -> re-deducts 3 (50 -> 47)
        res3 = self.client.put(f"/api/admin/orders/{order_id}/status", json={"status": "Verified"})
        self.assertEqual(res3.status_code, 200)
        self.db.expire_all()
        self.assertEqual(self.db.query(Perfume).filter(Perfume.id == 1).first().stock_quantity, 47)

        # Cancel again -> restores 3 (47 -> 50)
        res4 = self.client.put(f"/api/admin/orders/{order_id}/status", json={"status": "Cancelled"})
        self.assertEqual(res4.status_code, 200)
        self.db.expire_all()
        self.assertEqual(self.db.query(Perfume).filter(Perfume.id == 1).first().stock_quantity, 50)

    def test_order_rejects_invalid_expired_exhausted_ineligible_coupons_with_422(self):
        """Checkout rejects invalid/inactive/exhausted/expired/ineligible coupons with 422 and rolls back stock."""
        from datetime import datetime, timedelta

        self.db.add_all([
            Coupon(
                code="INACTIVE10",
                discount_type="percentage",
                discount_value=Decimal("10.00"),
                min_order_amount=Decimal("0"),
                max_uses=10,
                current_uses=0,
                is_active=False,
            ),
            Coupon(
                code="USEDUP10",
                discount_type="percentage",
                discount_value=Decimal("10.00"),
                min_order_amount=Decimal("0"),
                max_uses=1,
                current_uses=1,
                is_active=True,
            ),
            Coupon(
                code="EXPIRED10",
                discount_type="percentage",
                discount_value=Decimal("10.00"),
                min_order_amount=Decimal("0"),
                max_uses=10,
                current_uses=0,
                is_active=True,
                expires_at=datetime.utcnow() - timedelta(days=1),
            ),
            Coupon(
                code="BIGORDER500",
                discount_type="fixed",
                discount_value=Decimal("500.00"),
                min_order_amount=Decimal("10000.00"),
                max_uses=10,
                current_uses=0,
                is_active=True,
            ),
            Coupon(
                code="VALID10",
                discount_type="percentage",
                discount_value=Decimal("10.00"),
                min_order_amount=Decimal("1000.00"),
                max_uses=5,
                current_uses=0,
                is_active=True,
            ),
        ])
        self.db.commit()

        base_payload = {
            "customer_name": "Coupon Tester",
            "phone": "03001234567",
            "province": "Punjab",
            "city": "Lahore",
            "address": "House 9, Gulberg II",
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 1}],
        }

        for bad_code in ("NOPE123", "INACTIVE10", "USEDUP10", "EXPIRED10", "BIGORDER500"):
            payload = {**base_payload, "discount_code": bad_code}
            res = self.client.post("/api/orders", json=payload)
            self.assertEqual(res.status_code, 422, f"Expected 422 for coupon {bad_code}, got {res.status_code}")

        self.db.expire_all()
        self.assertEqual(self.db.query(Perfume).filter(Perfume.id == 1).first().stock_quantity, 50)
        self.assertEqual(self.db.query(Order).count(), 0)

        # Valid coupon succeeds and persists discount_code
        ok_res = self.client.post("/api/orders", json={**base_payload, "discount_code": "valid10"})
        self.assertEqual(ok_res.status_code, 200)
        ok_order = self.db.query(Order).filter(Order.order_ref == ok_res.json()["order_ref"]).first()
        self.assertEqual(ok_order.discount_code, "VALID10")
        self.assertEqual(float(ok_order.discount_amount), 350.0)

        # No coupon persists None (distinct phone avoids 10-minute duplicate order guard)
        plain_res = self.client.post("/api/orders", json={**base_payload, "phone": "03007654321"})
        self.assertEqual(plain_res.status_code, 200)
        plain_order = self.db.query(Order).filter(Order.order_ref == plain_res.json()["order_ref"]).first()
        self.assertIsNone(plain_order.discount_code)

    def test_strict_csp_and_production_cors_guardrails(self):
        """CSP uses strict script-src 'self' without Google Maps frame-src; prod CORS fails closed."""
        res = self.client.get("/api/perfumes")
        self.assertEqual(res.status_code, 200)
        csp = res.headers.get("Content-Security-Policy", "")
        self.assertIn("script-src 'self';", csp)
        script_directive = next(
            (part.strip() for part in csp.split(";") if part.strip().startswith("script-src")),
            "",
        )
        self.assertNotIn("'unsafe-inline'", script_directive)
        self.assertNotIn("'unsafe-eval'", script_directive)
        self.assertIn("frame-src 'self';", csp)
        self.assertNotIn("maps.google.com", csp)
        self.assertNotIn("www.google.com", csp)

        # Production CORS must reject empty, wildcard, and non-HTTPS origins
        for bad_origins in (None, "", "   ", "*", "https://scentice.pk,*", "http://scentice.pk"):
            with self.assertRaises(RuntimeError, msg=f"Expected RuntimeError for {bad_origins!r}"):
                main_module.resolve_allowed_origins(bad_origins, is_production=True)

        self.assertEqual(
            main_module.resolve_allowed_origins("https://scentice.pk, https://www.scentice.pk", is_production=True),
            ["https://scentice.pk", "https://www.scentice.pk"],
        )

    def test_post_sanitization_empty_inputs_rejected(self):
        """Whitespace-only or HTML-only inputs fail Pydantic min_length after sanitization."""
        order_base = {
            "customer_name": "Valid Name",
            "phone": "03001234567",
            "province": "Punjab",
            "city": "Lahore",
            "address": "House 12, Model Town",
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 1}],
        }
        self.assertEqual(
            self.client.post("/api/orders", json={**order_base, "customer_name": "   "}).status_code,
            422,
        )
        self.assertEqual(
            self.client.post("/api/orders", json={**order_base, "customer_name": "<b></b>"}).status_code,
            422,
        )
        self.assertEqual(
            self.client.post("/api/orders", json={**order_base, "address": "<script>x</script>   "}).status_code,
            422,
        )

        self.assertEqual(
            self.client.post(
                "/api/perfumes/1/reviews",
                json={"customer_name": "<b></b>", "rating": 5, "comment": "Great scent!"},
            ).status_code,
            422,
        )
        self.assertEqual(
            self.client.post(
                "/api/perfumes/1/reviews",
                json={"customer_name": "Hamza", "rating": 5, "comment": "     "},
            ).status_code,
            422,
        )

    def test_cms_route_validation_draft_visibility_and_sitemap_escaping(self):
        """Invalid CMS routes return 422, drafts are hidden publicly, and sitemap is valid escaped XML."""
        import xml.etree.ElementTree as ET

        self.login_as_admin()

        # Invalid route with XSS characters rejected
        bad_res = self.client.post(
            "/api/layout",
            json={"route": "/<script>", "page": {"title": "Bad"}, "components": []},
        )
        self.assertEqual(bad_res.status_code, 422)

        # Create unpublished draft
        draft_res = self.client.post(
            "/api/layout",
            json={
                "route": "/draft-campaign",
                "page": {"title": "Draft <b>Title</b>", "is_published": False},
                "components": [],
            },
        )
        self.assertEqual(draft_res.status_code, 200)

        # Admin can view draft and title is sanitized
        admin_get = self.client.get("/api/layout?route=/draft-campaign")
        self.assertEqual(admin_get.status_code, 200)
        self.assertEqual(admin_get.json()["page"]["title"], "Draft Title")
        self.assertFalse(admin_get.json()["page"]["is_published"])

        # Public client gets 404 on draft
        self.client.cookies.clear()
        pub_get = self.client.get("/api/layout?route=/draft-campaign")
        self.assertEqual(pub_get.status_code, 404)

        # Sitemap XML parses cleanly and omits unpublished drafts
        sitemap_res = self.client.get("/sitemap.xml")
        self.assertEqual(sitemap_res.status_code, 200)
        ET.fromstring(sitemap_res.text)
        self.assertNotIn("/draft-campaign", sitemap_res.text)

    def test_invalid_content_length_returns_400_and_coupon_pct_cap_and_duplicate_409(self):
        """Malformed Content-Length returns 400, >100% coupon returns 422, duplicate coupon returns 409."""
        bad_cl = self.client.post("/api/orders", content=b"{}", headers={"Content-Length": "abc"})
        self.assertEqual(bad_cl.status_code, 400)

        neg_cl = self.client.post("/api/orders", content=b"{}", headers={"Content-Length": "-5"})
        self.assertEqual(neg_cl.status_code, 400)

        self.login_as_admin()
        over_pct = self.client.post(
            "/api/admin/coupons",
            json={
                "code": "OVER150",
                "discount_type": "percentage",
                "discount_value": 150,
                "min_order_amount": 0,
                "max_uses": 10,
                "is_active": True,
            },
        )
        self.assertEqual(over_pct.status_code, 422)

        first = self.client.post(
            "/api/admin/coupons",
            json={
                "code": "DUPTEST",
                "discount_type": "percentage",
                "discount_value": 15,
                "min_order_amount": 0,
                "max_uses": 10,
                "is_active": True,
            },
        )
        self.assertEqual(first.status_code, 200)
        dup = self.client.post(
            "/api/admin/coupons",
            json={
                "code": "DUPTEST",
                "discount_type": "percentage",
                "discount_value": 15,
                "min_order_amount": 0,
                "max_uses": 10,
                "is_active": True,
            },
        )
        self.assertEqual(dup.status_code, 409)

        # Wildcard search escapes '%' instead of matching all perfumes
        self.assertEqual(self.client.get("/api/perfumes/search?q=%").json(), [])

        # Review pagination and SQL aggregation work cleanly
        for i in range(3):
            r = self.client.post(
                "/api/perfumes/1/reviews",
                json={"customer_name": f"User {i}", "rating": 5 if i < 2 else 2, "comment": "Lovely fragrance notes."},
            )
            self.assertEqual(r.status_code, 200)
        paged = self.client.get("/api/perfumes/1/reviews?page=1&limit=2")
        self.assertEqual(paged.status_code, 200)
        self.assertEqual(len(paged.json()), 2)
        catalog = self.client.get("/api/perfumes").json()
        aura = next(p for p in catalog if p["id"] == 1)
        self.assertEqual(aura["reviews_count"], 3)
        self.assertEqual(aura["average_rating"], 4.0)

    # -----------------------------------------------------------------------
    # 8. Security, Stock Hiding, Lockout, Dedup, Online Payment & Contact Tests
    # -----------------------------------------------------------------------

    def test_public_catalog_hides_stock_quantity_and_admin_exposes_it(self):
        """Public perfume APIs expose in_stock (no stock_quantity/low_stock); admin API exposes stock_quantity."""
        p2 = self.db.query(Perfume).filter(Perfume.id == 2).first()
        p2.stock_quantity = 0
        self.db.commit()

        catalog_res = self.client.get("/api/perfumes")
        self.assertEqual(catalog_res.status_code, 200)
        by_id = {p["id"]: p for p in catalog_res.json()}
        for item in by_id.values():
            self.assertNotIn("stock_quantity", item)
            self.assertNotIn("low_stock", item)
            self.assertIn("in_stock", item)
        self.assertIs(by_id[1]["in_stock"], True)
        self.assertIs(by_id[2]["in_stock"], False)

        search_res = self.client.get("/api/perfumes/search?q=Aura")
        self.assertEqual(search_res.status_code, 200)
        self.assertEqual(len(search_res.json()), 1)
        self.assertNotIn("stock_quantity", search_res.json()[0])
        self.assertNotIn("low_stock", search_res.json()[0])
        self.assertIs(search_res.json()[0]["in_stock"], True)

        related_res = self.client.get("/api/perfumes/1/related")
        self.assertEqual(related_res.status_code, 200)
        for item in related_res.json():
            self.assertNotIn("stock_quantity", item)
            self.assertNotIn("low_stock", item)
            self.assertIn("in_stock", item)

        self.login_as_admin()
        admin_res = self.client.get("/api/admin/perfumes")
        self.assertEqual(admin_res.status_code, 200)
        admin_by_id = {p["id"]: p for p in admin_res.json()}
        self.assertEqual(admin_by_id[1]["stock_quantity"], 50)
        self.assertIs(admin_by_id[1]["in_stock"], True)
        self.assertEqual(admin_by_id[2]["stock_quantity"], 0)
        self.assertIs(admin_by_id[2]["in_stock"], False)

    def test_admin_login_lockout_after_5_failures_and_reset(self):
        """5 consecutive failed logins trigger a 15-minute 429 lockout with Retry-After; /admin returns 404."""
        for attempt in range(5):
            res = self.client.post(
                "/api/admin/login",
                json={"username": TEST_ADMIN_USERNAME, "password": "WrongPassword!"},
            )
            self.assertEqual(res.status_code, 401, f"Expected 401 on attempt {attempt + 1}")

        # 6th attempt must be blocked even with the correct password
        locked = self.client.post(
            "/api/admin/login",
            json={"username": TEST_ADMIN_USERNAME, "password": TEST_ADMIN_PASSWORD},
        )
        self.assertEqual(locked.status_code, 429)
        retry_after = locked.headers.get("Retry-After")
        self.assertIsNotNone(retry_after)
        self.assertGreater(int(retry_after), 0)

        # Successful login resets failure streak
        admin_routes.reset_login_lockout()
        for _ in range(2):
            self.assertEqual(
                self.client.post(
                    "/api/admin/login",
                    json={"username": TEST_ADMIN_USERNAME, "password": "WrongPassword!"},
                ).status_code,
                401,
            )
        self.login_as_admin()
        for _ in range(4):
            self.assertEqual(
                self.client.post(
                    "/api/admin/login",
                    json={"username": TEST_ADMIN_USERNAME, "password": "WrongPassword!"},
                ).status_code,
                401,
            )

        # Obscured admin route behavior
        self.assertEqual(self.client.get("/admin").status_code, 404)
        self.assertEqual(self.client.get("/scentice-ops-7x9k").status_code, 200)

    def test_duplicate_order_within_10_minutes_returns_409(self):
        """Identical orders within 10 minutes return 409; cancelled or older orders are allowed."""
        from datetime import datetime, timedelta

        payload = {
            "customer_name": "Dedup Customer",
            "phone": "03001112233",
            "province": "Sindh",
            "city": "Hyderabad",
            "address": "House 12, Unit 7, Latifabad",
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 2}],
        }
        first = self.client.post("/api/orders", json=payload)
        self.assertEqual(first.status_code, 200)
        first_ref = first.json()["order_ref"]

        db_order = self.db.query(Order).filter(Order.order_ref == first_ref).first()
        self.assertIsNotNone(db_order.phone_hash)
        self.assertEqual(len(db_order.phone_hash), 64)
        self.assertIsNotNone(db_order.order_fingerprint)
        self.assertEqual(len(db_order.order_fingerprint), 64)

        # Exact duplicate within 10 minutes -> 409
        dup = self.client.post("/api/orders", json=payload)
        self.assertEqual(dup.status_code, 409)

        # Equivalent split line items summing to same qty -> 409
        split_dup = {
            **payload,
            "items": [{"perfume_id": 1, "qty": 1}, {"perfume_id": 1, "qty": 1}],
        }
        self.assertEqual(self.client.post("/api/orders", json=split_dup).status_code, 409)

        # Cancel original order -> resubmitting succeeds
        self.login_as_admin()
        self.assertEqual(
            self.client.put(f"/api/admin/orders/{db_order.id}/status", json={"status": "Cancelled"}).status_code,
            200,
        )
        second = self.client.post("/api/orders", json=payload)
        self.assertEqual(second.status_code, 200)
        second_ref = second.json()["order_ref"]

        # Backdate second order by 11 minutes -> resubmitting succeeds
        second_order = self.db.query(Order).filter(Order.order_ref == second_ref).first()
        second_order.created_at = datetime.utcnow() - timedelta(minutes=11)
        self.db.commit()

        third = self.client.post("/api/orders", json=payload)
        self.assertEqual(third.status_code, 200)

    def test_active_pending_order_cap_returns_429(self):
        """A phone number with >= 2 active pending orders is blocked with 429 until one is confirmed."""
        base = {
            "customer_name": "Repeat Buyer",
            "phone": "03005556677",
            "province": "Sindh",
            "city": "Hyderabad",
            "address": "House 8, Unit 6, Latifabad",
            "payment_method": "COD",
        }
        o1 = self.client.post("/api/orders", json={**base, "items": [{"perfume_id": 1, "qty": 1}]})
        self.assertEqual(o1.status_code, 200)
        o2 = self.client.post("/api/orders", json={**base, "items": [{"perfume_id": 2, "qty": 1}]})
        self.assertEqual(o2.status_code, 200)

        o3 = self.client.post(
            "/api/orders",
            json={**base, "items": [{"perfume_id": 1, "qty": 1}, {"perfume_id": 2, "qty": 1}]},
        )
        self.assertEqual(o3.status_code, 429)
        self.assertIn("WhatsApp", o3.json()["detail"])

        # Mark first order Verified -> third distinct order is now accepted
        self.login_as_admin()
        db_o1 = self.db.query(Order).filter(Order.order_ref == o1.json()["order_ref"]).first()
        self.assertEqual(
            self.client.put(f"/api/admin/orders/{db_o1.id}/status", json={"status": "Verified"}).status_code,
            200,
        )
        o3_retry = self.client.post(
            "/api/orders",
            json={**base, "items": [{"perfume_id": 1, "qty": 1}, {"perfume_id": 2, "qty": 1}]},
        )
        self.assertEqual(o3_retry.status_code, 200)

    def test_whatsapp_online_payment_accepted_and_invalid_rejected(self):
        """WHATSAPP_ONLINE orders succeed with stock reservation; unsupported methods return 422."""
        base = {
            "customer_name": "Online Buyer",
            "phone": "03009998877",
            "province": "Sindh",
            "city": "Karachi",
            "address": "House 14, Clifton Block 5",
            "items": [{"perfume_id": 1, "qty": 2}],
        }
        ok_res = self.client.post("/api/orders", json={**base, "payment_method": "WHATSAPP_ONLINE"})
        self.assertEqual(ok_res.status_code, 200)
        data = ok_res.json()
        self.assertEqual(data["payment_method"], "WHATSAPP_ONLINE")
        self.assertEqual(data["status"], "Pending_Verify")
        self.assertEqual(data["total_payable"], 7000.00)  # 2 * 3500, free shipping

        self.db.expire_all()
        self.assertEqual(self.db.query(Perfume).filter(Perfume.id == 1).first().stock_quantity, 48)

        for bad_method in ("CARD", "IBFT", "EasyPaisa", "JazzCash"):
            bad_res = self.client.post("/api/orders", json={**base, "payment_method": bad_method})
            self.assertEqual(bad_res.status_code, 422)

    def test_contact_message_submission_and_admin_lifecycle(self):
        """POST /api/contact validates & sanitizes; admin endpoints require auth and support list/read/delete."""
        # Validation failures
        self.assertEqual(
            self.client.post(
                "/api/contact",
                json={
                    "name": "Ali",
                    "contact_info": "03001234567",
                    "reason": "Order Inquiry",
                    "message": "Short",
                },
            ).status_code,
            422,
        )
        self.assertEqual(
            self.client.post(
                "/api/contact",
                json={
                    "name": "<b></b>",
                    "contact_info": "03001234567",
                    "reason": "Order Inquiry",
                    "message": "This is a valid length message.",
                },
            ).status_code,
            422,
        )
        self.assertEqual(
            self.client.post(
                "/api/contact",
                json={
                    "name": "Ali Raza",
                    "contact_info": "03001234567",
                    "reason": "Invalid Reason",
                    "message": "This is a valid length message.",
                },
            ).status_code,
            422,
        )

        # Valid sanitized submission
        create_res = self.client.post(
            "/api/contact",
            json={
                "name": "<b>Ali Raza</b>",
                "contact_info": "03001234567",
                "reason": "Bulk / Gift Order",
                "message": "Interested in 20 gift sets.<script>alert(1)</script>",
            },
        )
        self.assertEqual(create_res.status_code, 201)
        created = create_res.json()
        msg_id = created["id"]
        self.assertEqual(created["name"], "Ali Raza")
        self.assertNotIn("<script>", created["message"])
        self.assertIs(created["is_read"], False)

        # Unauthenticated admin calls rejected
        self.assertEqual(self.client.get("/api/admin/messages").status_code, 401)
        self.assertEqual(self.client.put(f"/api/admin/messages/{msg_id}/read").status_code, 401)
        self.assertEqual(self.client.delete(f"/api/admin/messages/{msg_id}").status_code, 401)

        # Authenticated admin lifecycle
        self.login_as_admin()
        list_res = self.client.get("/api/admin/messages")
        self.assertEqual(list_res.status_code, 200)
        self.assertEqual(len(list_res.json()), 1)
        self.assertEqual(list_res.json()[0]["id"], msg_id)

        read_res = self.client.put(f"/api/admin/messages/{msg_id}/read", json={"is_read": True})
        self.assertEqual(read_res.status_code, 200)
        self.assertIs(read_res.json()["is_read"], True)

        del_res = self.client.delete(f"/api/admin/messages/{msg_id}")
        self.assertEqual(del_res.status_code, 200)
        self.assertEqual(self.client.delete(f"/api/admin/messages/{msg_id}").status_code, 404)
        self.assertEqual(self.client.get("/api/admin/messages").json(), [])


if __name__ == "__main__":
    unittest.main()
