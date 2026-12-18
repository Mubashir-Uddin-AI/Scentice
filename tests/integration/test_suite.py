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
    Perfume, Collection, Review, Order, OrderItem, Coupon,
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
        self.db = SessionLocal()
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

        # Public GET endpoints remain accessible without auth
        self.assertEqual(self.client.get("/api/layout?route=/").status_code, 200)
        self.assertEqual(self.client.get("/api/cms/components").status_code, 200)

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
                "orders", "order_items", "coupons", "pages",
                "components_registry", "page_components", "navigation_links",
                "design_tokens", "alembic_version",
            }
            self.assertTrue(expected_tables.issubset(tables), f"Missing tables: {expected_tables - tables}")
            self.assertEqual(version, "0002_add_perfume_description")

            conn2 = sqlite3.connect(str(tmp_db))
            perfume_cols = {row[1] for row in conn2.execute("PRAGMA table_info(perfumes)").fetchall()}
            conn2.close()
            self.assertIn("description", perfume_cols)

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


if __name__ == "__main__":
    unittest.main()
