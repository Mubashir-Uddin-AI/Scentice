"""
Scentice Headless CMS E2E Test Suite
Covers API (FastAPI TestClient) and UI (Playwright) E2E flows for CMS layouts,
cookie-authenticated layout mutations, XSS sanitization, and transaction rollbacks.

Run: python tests/e2e/cms_e2e_test.py
"""

import os
import sys
import time
import json
import shutil
import socket
import tempfile
import subprocess
import unittest
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent.parent.parent
BACKEND_DIR = ROOT_DIR / "backend"
_CMS_TMP_DIR = tempfile.TemporaryDirectory(prefix="scentice_cms_e2e_")
CMS_TEST_DB = Path(_CMS_TMP_DIR.name) / "cms_test.db"
CMS_TEST_PORT = 8081
CMS_BASE_URL = f"http://127.0.0.1:{CMS_TEST_PORT}"

if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

TEST_ENCRYPTION_KEY = "fS4J9_0hYV-8fS-1G_S4J9_0hYV-8fS-1G_S4J9_0hY="
TEST_ADMIN_SECRET_KEY = "test-admin-secret-key-for-scentice-cms-e2e-tests-1234567890"
TEST_ADMIN_USERNAME = "admin"
TEST_ADMIN_PASSWORD = "TestAdminPassword123!"

os.environ["DATABASE_URL"] = f"sqlite:///{CMS_TEST_DB.as_posix()}"
os.environ["ENCRYPTION_KEY"] = TEST_ENCRYPTION_KEY
os.environ["SCENTICE_ENV"] = "testing"
os.environ["ADMIN_SECRET_KEY"] = TEST_ADMIN_SECRET_KEY
os.environ["ADMIN_USERNAME"] = TEST_ADMIN_USERNAME

try:
    from fastapi.testclient import TestClient
    from playwright.sync_api import sync_playwright
except ImportError:
    print("[ERROR] Testing dependencies missing. Please install fastapi, playwright, sqlalchemy, httpx.")
    sys.exit(1)

from security import hash_password

os.environ["ADMIN_PASSWORD_HASH"] = hash_password(TEST_ADMIN_PASSWORD)

from main import app
from database import SessionLocal, Base, engine
from models import Page, ComponentRegistry, PageComponent, NavigationLink, DesignToken
import routes.admin as admin_routes


class ScenticeCMSE2ETests(unittest.TestCase):
    server_process = None
    playwright = None
    browser = None

    @classmethod
    def setUpClass(cls):
        """Setup isolated test database and start backend server on port 8081 for Playwright."""
        engine.dispose()
        Base.metadata.drop_all(bind=engine)
        Base.metadata.create_all(bind=engine)

        try:
            cls.server_running_externally = cls.is_port_open(CMS_TEST_PORT)
            if not cls.server_running_externally:
                print(f"[INFO] Starting FastAPI server on port {CMS_TEST_PORT}...")
                main_py = BACKEND_DIR / "main.py"
                env = os.environ.copy()
                env["PORT"] = str(CMS_TEST_PORT)
                cls.server_process = subprocess.Popen(
                    [sys.executable, str(main_py)],
                    cwd=str(BACKEND_DIR),
                    env=env,
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
                for _ in range(30):
                    if cls.is_port_open(CMS_TEST_PORT):
                        break
                    time.sleep(0.5)
                else:
                    raise RuntimeError(f"Failed to start FastAPI CMS test server on port {CMS_TEST_PORT}")

            cls.playwright = sync_playwright().start()
            cls.browser = cls.playwright.chromium.launch(headless=True)
            cls.client = TestClient(app)
        except Exception:
            cls.tearDownClass()
            raise

    @classmethod
    def tearDownClass(cls):
        """Cleanup processes, client, and temporary DB."""
        if getattr(cls, "client", None):
            try:
                cls.client.close()
            except Exception:
                pass
        if cls.browser:
            cls.browser.close()
        if cls.playwright:
            cls.playwright.stop()
        if cls.server_process:
            if sys.platform.startswith("win"):
                subprocess.run(
                    ["taskkill", "/F", "/T", "/PID", str(cls.server_process.pid)],
                    stdout=subprocess.DEVNULL,
                    stderr=subprocess.DEVNULL,
                )
            else:
                cls.server_process.terminate()
                try:
                    cls.server_process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    cls.server_process.kill()
            try:
                cls.server_process.wait(timeout=5)
            except Exception:
                pass

        try:
            Base.metadata.drop_all(bind=engine)
        except Exception:
            pass
        engine.dispose()
        shutil.rmtree(_CMS_TMP_DIR.name, ignore_errors=True)

    @classmethod
    def is_port_open(cls, port):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(1.0)
            return s.connect_ex(("127.0.0.1", port)) == 0

    def setUp(self):
        """Seed clean data before every test."""
        self.client.cookies.clear()
        self.db = SessionLocal()
        self.db.query(PageComponent).delete()
        self.db.query(Page).delete()
        self.db.query(NavigationLink).delete()
        self.db.query(DesignToken).delete()
        self.db.query(ComponentRegistry).delete()
        self.db.commit()
        self.seed_cms_data()

    def tearDown(self):
        self.db.close()

    def login_as_admin(self):
        """Authenticate TestClient via HttpOnly cookie login."""
        res = self.client.post(
            "/api/admin/login",
            json={"username": TEST_ADMIN_USERNAME, "password": TEST_ADMIN_PASSWORD},
        )
        self.assertEqual(res.status_code, 200)
        return res

    @staticmethod
    def _stub_external_resources(context):
        """Short-circuit non-critical external analytics/font CDNs to prevent Playwright load hangs."""
        def handle_route(route):
            url = route.request.url
            if any(host in url for host in (
                "googletagmanager.com",
                "google-analytics.com",
                "fonts.googleapis.com",
                "fonts.gstatic.com",
            )):
                route.fulfill(status=200, content_type="text/css", body="")
            else:
                route.continue_()

        context.route("**/*", handle_route)

    def new_isolated_context(self):
        context = self.browser.new_context()
        self._stub_external_resources(context)
        return context

    @staticmethod
    def layout_payload(
        route="/",
        title="Home Page",
        components=None,
        seo_description=None,
        seo_keywords=None,
        is_published=True,
    ):
        return {
            "route": route,
            "page": {
                "title": title,
                "seo_description": seo_description,
                "seo_keywords": seo_keywords,
                "is_published": is_published,
            },
            "components": components if components is not None else [],
        }

    def seed_cms_data(self):
        """Seed pages, component registry, navigation links, and design tokens."""
        self.home_page = Page(
            route="/",
            title="Home Page",
            seo_description="Premium Scentice Fragrances",
            seo_keywords="perfume, luxury",
        )
        self.about_page = Page(
            route="/about",
            title="About Scentice",
            seo_description="Our Legacy",
            seo_keywords="heritage, fragrance",
        )
        self.db.add(self.home_page)
        self.db.add(self.about_page)
        self.db.flush()

        self.hero_reg = ComponentRegistry(
            name="HERO",
            description="Hero section",
            schema_json=json.dumps({"type": "object", "properties": {"title": {"type": "string"}}}),
        )
        self.grid_reg = ComponentRegistry(
            name="GRID",
            description="Grid section",
            schema_json=json.dumps({"type": "object", "properties": {"title": {"type": "string"}}}),
        )
        self.story_reg = ComponentRegistry(
            name="STORY",
            description="Story section",
            schema_json=json.dumps({"type": "object", "properties": {"story_title": {"type": "string"}}}),
        )
        self.db.add(self.hero_reg)
        self.db.add(self.grid_reg)
        self.db.add(self.story_reg)
        self.db.flush()

        self.hero_comp = PageComponent(
            page_id=self.home_page.id,
            component_id=self.hero_reg.id,
            sort_order=1,
            content_json=json.dumps({
                "title": "Aura Oud",
                "subtitle": "Premium Amber Oud",
                "image_url": "/static/images/aura_oud.png",
            }),
        )
        self.about_comp = PageComponent(
            page_id=self.about_page.id,
            component_id=self.story_reg.id,
            sort_order=1,
            content_json=json.dumps({
                "story_title": "Our Legacy",
                "paragraphs": ["Crafted in Pakistan."],
                "founder_message": "Signature luxury.",
            }),
        )
        self.db.add(self.hero_comp)
        self.db.add(self.about_comp)

        self.nav_home = NavigationLink(label="Home", url="/", menu_type="header", sort_order=1)
        self.nav_about = NavigationLink(label="About", url="/about", menu_type="header", sort_order=2)
        self.db.add(self.nav_home)
        self.db.add(self.nav_about)

        self.bg_token = DesignToken(token_group="colors", token_key="background_color", token_value="#FAF8F5")
        self.radius_token = DesignToken(token_group="dimensions", token_key="border_radius", token_value="8px")
        self.db.add(self.bg_token)
        self.db.add(self.radius_token)

        self.db.commit()

    # =========================================================================
    # TIER 1: Feature Coverage
    # =========================================================================

    def test_01_t1_get_layout_root(self):
        """GET /api/layout with valid root route returns expected layout schema."""
        res = self.client.get("/api/layout?route=/")
        self.assertEqual(res.status_code, 200)
        data = res.json()
        self.assertEqual(data["page"]["title"], "Home Page")
        self.assertEqual(data["components"][0]["name"], "HERO")
        self.assertEqual(data["design_tokens"]["background_color"], "#FAF8F5")

    def test_02_t1_get_layout_missing_route(self):
        """GET /api/layout without route param returns 422."""
        res = self.client.get("/api/layout")
        self.assertEqual(res.status_code, 422)

    def test_03_t1_get_layout_not_found(self):
        """GET /api/layout with non-existent route returns 404."""
        res = self.client.get("/api/layout?route=/non-existent")
        self.assertEqual(res.status_code, 404)

    def test_04_t1_get_layout_sorting_order(self):
        """GET /api/layout returns components sorted by sort_order."""
        second_comp = PageComponent(
            page_id=self.home_page.id,
            component_id=self.grid_reg.id,
            sort_order=2,
            content_json=json.dumps({"title": "Collection", "data_source": "perfumes"}),
        )
        self.db.add(second_comp)
        self.db.commit()

        res = self.client.get("/api/layout?route=/")
        data = res.json()
        self.assertEqual(len(data["components"]), 2)
        self.assertEqual(data["components"][0]["sort_order"], 1)
        self.assertEqual(data["components"][1]["sort_order"], 2)

    def test_05_t1_get_layout_navigation_links(self):
        """GET /api/layout returns navigation links list."""
        res = self.client.get("/api/layout?route=/")
        data = res.json()
        self.assertGreaterEqual(len(data["navigation"]), 2)
        self.assertEqual(data["navigation"][0]["label"], "Home")

    def test_06_t1_post_layout_success(self):
        """POST /api/layout with admin cookie updates existing page metadata and components."""
        self.login_as_admin()
        payload = self.layout_payload(
            route="/",
            title="Updated Home Page",
            seo_description="New SEO Description",
            components=[
                {
                    "name": "HERO",
                    "sort_order": 1,
                    "content": {"title": "Updated Title", "subtitle": "Updated Subtitle"},
                }
            ],
        )
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["status"], "success")

        res_get = self.client.get("/api/layout?route=/")
        data = res_get.json()
        self.assertEqual(data["page"]["title"], "Updated Home Page")
        self.assertEqual(data["components"][0]["content"]["title"], "Updated Title")

    def test_07_t1_put_layout_success(self):
        """PUT /api/layout with admin cookie updates page while preserving design tokens."""
        self.login_as_admin()
        payload = self.layout_payload(route="/", title="PUT Updated Home", components=[])
        res = self.client.put("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)

        res_get = self.client.get("/api/layout?route=/")
        data = res_get.json()
        self.assertEqual(data["page"]["title"], "PUT Updated Home")
        self.assertEqual(data["design_tokens"]["border_radius"], "8px")

    def test_08_t1_post_layout_validation_failure(self):
        """POST /api/layout rejects malformed JSON payload structure with 422."""
        self.login_as_admin()
        res = self.client.post("/api/layout", json={"route": "/"})
        self.assertEqual(res.status_code, 422)

    def test_09_t1_post_layout_unauthorized(self):
        """POST/PUT /api/layout return 401 without admin session cookie or with Bearer token only."""
        payload = self.layout_payload(route="/", title="Unauthorized Update")

        res_post = self.client.post("/api/layout", json=payload)
        self.assertEqual(res_post.status_code, 401)

        res_put = self.client.put("/api/layout", json=payload)
        self.assertEqual(res_put.status_code, 401)

        token = admin_routes.generate_token(TEST_ADMIN_USERNAME)
        res_bearer = self.client.post(
            "/api/layout",
            json=payload,
            headers={"Authorization": f"Bearer {token}"},
        )
        self.assertEqual(res_bearer.status_code, 401)

    def test_10_t1_post_layout_immediate_reflection(self):
        """POST /api/layout saves changes immediately reflecting on subsequent GET."""
        self.login_as_admin()
        payload = self.layout_payload(route="/", title="Immediate Reflection Test", components=[])
        res_post = self.client.post("/api/layout", json=payload)
        self.assertEqual(res_post.status_code, 200)

        res = self.client.get("/api/layout?route=/")
        self.assertEqual(res.json()["page"]["title"], "Immediate Reflection Test")

    def test_11_t1_frontend_dynamic_rendering(self):
        """Playwright navigates to homepage and dynamically renders HERO layout component."""
        with self.new_isolated_context() as context:
            page = context.new_page()
            page.goto(CMS_BASE_URL, wait_until="domcontentloaded")
            page.wait_for_selector("[data-component='HERO']")
            self.assertTrue(page.locator("text=Aura Oud").is_visible())

    def test_12_t1_frontend_routing_rerender(self):
        """Playwright renders dynamic page layout for /about route."""
        with self.new_isolated_context() as context:
            page = context.new_page()
            page.goto(f"{CMS_BASE_URL}/about", wait_until="domcontentloaded")
            page.wait_for_function("document.title.includes('About Scentice')")
            self.assertIn("About Scentice", page.title())

    def test_13_t1_frontend_design_token_injection(self):
        """Playwright asserts design tokens are dynamically injected into root CSS variables."""
        with self.new_isolated_context() as context:
            page = context.new_page()
            page.goto(CMS_BASE_URL, wait_until="domcontentloaded")
            page.wait_for_selector("[data-component='HERO']")
            root_bg = page.evaluate(
                "getComputedStyle(document.documentElement).getPropertyValue('--background-color')"
            )
            self.assertEqual(root_bg.strip(), "#FAF8F5")

    def test_14_t1_frontend_404_handling(self):
        """Playwright asserts accessing non-existent route displays 404 page."""
        with self.new_isolated_context() as context:
            page = context.new_page()
            page.goto(f"{CMS_BASE_URL}/invalid-url-path", wait_until="domcontentloaded")
            page.wait_for_selector("h1:has-text('404')")
            self.assertTrue(page.locator("h1:has-text('404')").is_visible())

    def test_15_t1_frontend_state_preservation(self):
        """Playwright asserts header navigation stays intact across route renders."""
        with self.new_isolated_context() as context:
            page = context.new_page()
            page.goto(CMS_BASE_URL, wait_until="domcontentloaded")
            nav_links_count = page.locator("header nav a").count()
            self.assertGreater(nav_links_count, 0)
            page.goto(f"{CMS_BASE_URL}/about", wait_until="domcontentloaded")
            page.wait_for_function("document.title.includes('About Scentice')")
            self.assertEqual(page.locator("header nav a").count(), nav_links_count)

    def test_16_t1_admin_portal_requires_login(self):
        """Playwright verifies /admin shows authentication overlay when unauthenticated."""
        with self.new_isolated_context() as context:
            page = context.new_page()
            page.goto(f"{CMS_BASE_URL}/admin", wait_until="domcontentloaded")
            page.wait_for_selector("#login-wrapper")
            self.assertTrue(page.locator("#login-wrapper").is_visible())
            self.assertTrue(page.locator("#login-form #username").is_visible())
            self.assertTrue(page.locator("#login-form #password").is_visible())

    def test_21_t1_security_xss_script_payload(self):
        """POST /api/layout with script injection payload strips script tags before persisting."""
        self.login_as_admin()
        payload = self.layout_payload(
            route="/",
            title="Home Page",
            components=[
                {
                    "name": "HERO",
                    "sort_order": 1,
                    "content": {"title": "Home <script>alert('xss')</script>"},
                }
            ],
        )
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)

        res_get = self.client.get("/api/layout?route=/")
        self.assertEqual(res_get.json()["components"][0]["content"]["title"], "Home")

    def test_22_t1_security_xss_iframe_payload(self):
        """POST /api/layout with iframe payload strips iframe elements."""
        self.login_as_admin()
        payload = self.layout_payload(
            route="/",
            title="Home Page",
            components=[
                {
                    "name": "HERO",
                    "sort_order": 1,
                    "content": {"title": "Page <iframe src='javascript:alert(1)'></iframe>"},
                }
            ],
        )
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)
        res_get = self.client.get("/api/layout?route=/")
        self.assertNotIn("iframe", res_get.json()["components"][0]["content"]["title"])

    def test_23_t1_security_xss_event_handler(self):
        """POST /api/layout with inline javascript event handlers strips them."""
        self.login_as_admin()
        payload = self.layout_payload(
            route="/",
            title="Home Page",
            components=[
                {"name": "HERO", "sort_order": 1, "content": {"title": "<img src=x onerror=alert(1)>"}}
            ],
        )
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)
        res_get = self.client.get("/api/layout?route=/")
        title_content = res_get.json()["components"][0]["content"]["title"]
        self.assertNotIn("onerror", title_content)
        self.assertNotIn("alert", title_content)

    def test_24_t1_security_xss_execution_prevention(self):
        """Playwright navigates to storefront, verifying no malicious dialogs trigger."""
        with self.new_isolated_context() as context:
            page = context.new_page()
            alerts = []
            page.on("dialog", lambda dialog: alerts.append(dialog.message))
            page.goto(CMS_BASE_URL, wait_until="domcontentloaded")
            page.wait_for_selector("[data-component='HERO']")
            self.assertEqual(alerts, [])

    def test_25_t1_security_sql_injection_bypass(self):
        """POST /api/layout safely handles SQL injection characters in route without corrupting DB."""
        self.login_as_admin()
        payload = self.layout_payload(route="/' OR 1=1 --", title="SQL Injection Test")
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)
        res_get = self.client.get("/api/layout?route=/")
        self.assertEqual(res_get.json()["page"]["title"], "Home Page")

    def test_26_t1_rollback_database_error(self):
        """Database updates rollback completely if an unregistered component fails mid-transaction."""
        self.login_as_admin()
        payload = self.layout_payload(
            route="/",
            title="Failed Title",
            components=[{"name": "NON_EXISTENT_COMPONENT", "sort_order": 1, "content": {}}],
        )
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 400)

        res_get = self.client.get("/api/layout?route=/")
        self.assertEqual(res_get.json()["page"]["title"], "Home Page")
        self.assertEqual(res_get.json()["components"][0]["content"]["title"], "Aura Oud")

    # =========================================================================
    # TIER 2: Boundary & Corner Cases
    # =========================================================================

    def test_31_t2_get_layout_long_route(self):
        """GET /api/layout accepts long routes without crashing."""
        long_route = "/" + "a" * 900
        res = self.client.get(f"/api/layout?route={long_route}")
        self.assertEqual(res.status_code, 404)

    def test_32_t2_get_layout_special_chars(self):
        """GET /api/layout handles Unicode and emoji characters in route param."""
        emoji_route = "/🔥-sale-2026"
        res = self.client.get(f"/api/layout?route={emoji_route}")
        self.assertEqual(res.status_code, 404)

    def test_33_t2_get_layout_empty_components(self):
        """GET /api/layout with zero registered layout components returns empty array."""
        self.db.query(PageComponent).delete()
        self.db.commit()
        res = self.client.get("/api/layout?route=/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["components"], [])

    def test_34_t2_get_layout_null_tokens(self):
        """GET /api/layout returns empty dict when design tokens table is empty."""
        self.db.query(DesignToken).delete()
        self.db.commit()
        res = self.client.get("/api/layout?route=/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.json()["design_tokens"], {})

    def test_36_t2_post_layout_max_size_limit(self):
        """POST /api/layout with payload near/over 1 MB limit is either processed or blocked with 413."""
        self.login_as_admin()
        large_json = self.layout_payload(
            route="/",
            title="Large Payload",
            components=[
                {"name": "HERO", "sort_order": i, "content": {"text": "A" * 5000}}
                for i in range(150)
            ],
        )
        res = self.client.post("/api/layout", json=large_json)
        self.assertIn(res.status_code, [200, 413])

    def test_37_t2_post_layout_null_seo_metadata(self):
        """POST /api/layout handles empty/null SEO fields cleanly."""
        self.login_as_admin()
        payload = self.layout_payload(
            route="/",
            title="Home Page",
            seo_description="",
            seo_keywords=None,
        )
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)

    def test_38_t2_post_layout_empty_title_rejected(self):
        """POST /api/layout rejects empty page title with 422."""
        self.login_as_admin()
        payload = self.layout_payload(route="/", title="")
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 422)

    def test_40_t2_post_layout_wipe_components(self):
        """POST /api/layout allows sending empty components list to clear page components."""
        self.login_as_admin()
        payload = self.layout_payload(route="/", title="Home Page", components=[])
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)
        res_get = self.client.get("/api/layout?route=/")
        self.assertEqual(res_get.json()["components"], [])

    def test_51_t2_security_nested_xss_payload(self):
        """POST /api/layout strips XSS payloads nested inside component content dicts/lists."""
        self.login_as_admin()
        payload = self.layout_payload(
            route="/",
            title="Home Page",
            components=[
                {
                    "name": "GRID",
                    "sort_order": 1,
                    "content": {
                        "columns": 3,
                        "items": [{"nested_title": "<script>alert(9)</script>Safe"}],
                    },
                }
            ],
        )
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)
        res_get = self.client.get("/api/layout?route=/")
        items = res_get.json()["components"][0]["content"]["items"]
        self.assertNotIn("script", items[0]["nested_title"])

    def test_52_t2_security_complex_svg_xss(self):
        """POST /api/layout sanitizes SVG elements embedded with event handlers."""
        self.login_as_admin()
        payload = self.layout_payload(
            route="/",
            title="Home Page",
            components=[
                {"name": "HERO", "sort_order": 1, "content": {"title": "<svg><rect onload=alert(1)></svg>"}}
            ],
        )
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)
        res_get = self.client.get("/api/layout?route=/")
        content = res_get.json()["components"][0]["content"]["title"]
        self.assertNotIn("onload", content)

    def test_53_t2_security_javascript_uri_scheme(self):
        """Frontend CMS interpreter neutralizes 'javascript:' URI schemes in HERO image_url."""
        self.login_as_admin()
        payload = self.layout_payload(
            route="/",
            title="Home Page",
            components=[
                {"name": "HERO", "sort_order": 1, "content": {"title": "Safe", "image_url": "javascript:alert(1)"}}
            ],
        )
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)

        with self.new_isolated_context() as context:
            page = context.new_page()
            page.goto(CMS_BASE_URL, wait_until="domcontentloaded")
            page.wait_for_selector("[data-component='HERO'] img")
            src = page.locator("[data-component='HERO'] img").get_attribute("src")
            self.assertNotIn("javascript:", (src or "").lower())

    # =========================================================================
    # TIER 3 & 4: Cross-Feature & Real-World Scenarios
    # =========================================================================

    def test_61_t3_cross_get_post_visibility(self):
        """POST /api/layout modifications are immediately retrievable via GET /api/layout."""
        self.login_as_admin()
        res_post = self.client.post(
            "/api/layout",
            json=self.layout_payload(route="/about", title="New Legacy"),
        )
        self.assertEqual(res_post.status_code, 200)
        res = self.client.get("/api/layout?route=/about")
        self.assertEqual(res.json()["page"]["title"], "New Legacy")

    def test_62_t3_cross_post_frontend_reload(self):
        """POST /api/layout updates reflect on frontend reload in Playwright."""
        self.login_as_admin()
        with self.new_isolated_context() as context:
            page = context.new_page()
            page.goto(CMS_BASE_URL, wait_until="domcontentloaded")
            page.wait_for_selector("text=Aura Oud")
            self.assertTrue(page.locator("text=Aura Oud").is_visible())

            res_post = self.client.post(
                "/api/layout",
                json=self.layout_payload(
                    route="/",
                    title="Home Page",
                    components=[{"name": "HERO", "sort_order": 1, "content": {"title": "Amber Dream"}}],
                ),
            )
            self.assertEqual(res_post.status_code, 200)

            page.reload(wait_until="domcontentloaded")
            page.wait_for_selector("text=Amber Dream")
            self.assertTrue(page.locator("text=Amber Dream").is_visible())

    def test_65_t3_cross_post_security_sanitization(self):
        """POST /api/layout sanitizes script payloads before committing transaction."""
        self.login_as_admin()
        payload = self.layout_payload(
            route="/",
            title="Home Page",
            components=[
                {
                    "name": "HERO",
                    "sort_order": 1,
                    "content": {"title": "<script>console.log('xss')</script>Safe"},
                }
            ],
        )
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)
        res_get = self.client.get("/api/layout?route=/")
        self.assertEqual(res_get.json()["components"][0]["content"]["title"], "Safe")

    def test_66_t3_cross_post_atomic_transactions(self):
        """Multi-component layout update rolls back everything if an unregistered component is included."""
        self.login_as_admin()
        payload = self.layout_payload(
            route="/",
            title="Partially Valid Title",
            components=[
                {"name": "HERO", "sort_order": 1, "content": {"title": "Partially Valid Hero"}},
                {"name": "INVALID_WIDGET", "sort_order": 2, "content": {}},
            ],
        )
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 400)

        res_get = self.client.get("/api/layout?route=/")
        self.assertEqual(res_get.json()["page"]["title"], "Home Page")
        self.assertEqual(res_get.json()["components"][0]["content"]["title"], "Aura Oud")

    def test_67_t4_scenario_storefront_rebranding(self):
        """Scenario: Storefront rebranding via authenticated POST /api/layout reflects in Playwright."""
        self.login_as_admin()
        payload = self.layout_payload(
            route="/",
            title="Scentice - Eid Collection 2026",
            components=[
                {
                    "name": "HERO",
                    "sort_order": 1,
                    "content": {"title": "Oud Royale", "subtitle": "Scent of Royalty"},
                }
            ],
        )
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)

        with self.new_isolated_context() as context:
            page = context.new_page()
            page.goto(CMS_BASE_URL, wait_until="domcontentloaded")
            page.wait_for_selector("[data-component='HERO']")
            self.assertTrue(page.locator("text=Oud Royale").is_visible())

    def test_68_t4_scenario_create_publish_campaign(self):
        """Scenario: Creating a new campaign route via POST /api/layout makes it retrievable via API."""
        self.login_as_admin()
        payload = self.layout_payload(
            route="/eid-sale",
            title="Eid Grand Sale - 50% Off",
            components=[
                {
                    "name": "HERO",
                    "sort_order": 1,
                    "content": {"title": "Eid Festive Sale", "subtitle": "Limited time only"},
                }
            ],
        )
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)

        res_get = self.client.get("/api/layout?route=/eid-sale")
        self.assertEqual(res_get.status_code, 200)
        self.assertEqual(res_get.json()["components"][0]["content"]["title"], "Eid Festive Sale")

    def test_69_t4_scenario_malicious_xss_bypass(self):
        """Scenario: Malicious contributor XSS attempt is sanitized and does not execute in Playwright."""
        self.login_as_admin()
        payload = self.layout_payload(
            route="/",
            title="Safe Page",
            components=[
                {
                    "name": "HERO",
                    "sort_order": 1,
                    "content": {
                        "title": "<img src=x onerror=alert(1)>Safe Title",
                        "subtitle": "Hello <iframe src='javascript:alert(2)'></iframe>",
                    },
                }
            ],
        )
        res = self.client.post("/api/layout", json=payload)
        self.assertEqual(res.status_code, 200)

        with self.new_isolated_context() as context:
            page = context.new_page()
            alerts = []
            page.on("dialog", lambda dialog: alerts.append(dialog.message))
            page.goto(CMS_BASE_URL, wait_until="domcontentloaded")
            page.wait_for_selector("[data-component='HERO'] h1")
            self.assertEqual(alerts, [])
            title_text = page.locator("[data-component='HERO'] h1").inner_text()
            self.assertNotIn("onerror", title_text)
            self.assertIn("Safe Title", title_text)


if __name__ == "__main__":
    unittest.main()
