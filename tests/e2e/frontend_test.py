"""
Scentice Automated Frontend UI/UX Verification Tests
Launches a headless browser (Playwright), navigates to the running server,
and verifies Catalog, Scent Finder Quiz, Shopping Cart, Checkout Form, and console errors.

Run: python backend/frontend_test.py
"""

import os
import sys
import time
import socket
import subprocess
import re
from pathlib import Path
import unittest

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print("[ERROR] Playwright library missing. Run: pip install playwright && python -m playwright install chromium")
    sys.exit(1)


class ScenticeFrontendTestCase(unittest.TestCase):
    server_process = None

    @classmethod
    def setUpClass(cls):
        """Start the backend server if not running, and launch headless browser."""
        cls.server_running_externally = cls.is_port_open(8080)
        if not cls.server_running_externally:
            print("[INFO] Server not running on port 8080. Starting it in the background...")
            backend_dir = Path(__file__).resolve().parent.parent.parent / "backend"
            main_py = backend_dir / "main.py"
            
            # Start backend server subprocess with test security defaults if .env is absent
            server_env = os.environ.copy()
            server_env.setdefault("ENCRYPTION_KEY", "fS4J9_0hYV-8fS-1G_S4J9_0hYV-8fS-1G_S4J9_0hY=")
            server_env.setdefault("ADMIN_SECRET_KEY", "test-admin-secret-key-for-scentice-frontend-tests-1234567890")
            server_env.setdefault("ADMIN_USERNAME", "admin")
            if not server_env.get("ADMIN_PASSWORD_HASH"):
                if str(backend_dir) not in sys.path:
                    sys.path.insert(0, str(backend_dir))
                os.environ["ENCRYPTION_KEY"] = server_env["ENCRYPTION_KEY"]
                from security import hash_password
                server_env["ADMIN_PASSWORD_HASH"] = hash_password("TestAdminPassword123!")

            cls.server_process = subprocess.Popen(
                [sys.executable, str(main_py)],
                cwd=str(backend_dir),
                env=server_env,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL
            )
            
            # Wait for port 8080 to open (up to 10 seconds)
            for _ in range(20):
                if cls.is_port_open(8080):
                    print("[INFO] Server started successfully on port 8080.")
                    break
                time.sleep(0.5)
            else:
                cls.tearDownClass()
                raise RuntimeError("Failed to start server on port 8080")
        else:
            print("[INFO] Server is already running on port 8080. Running tests against it.")

        # Initialize Playwright and Launch Headless Chromium
        cls.playwright = sync_playwright().start()
        cls.browser = cls.playwright.chromium.launch(headless=True)

    @classmethod
    def tearDownClass(cls):
        """Cleanup browser instance and stop background server if started by us."""
        if hasattr(cls, 'browser') and cls.browser:
            cls.browser.close()
        if hasattr(cls, 'playwright') and cls.playwright:
            cls.playwright.stop()
        
        if cls.server_process:
            print("[INFO] Stopping background server...")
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
            except Exception:
                pass
            print("[INFO] Background server stopped.")

    @classmethod
    def is_port_open(cls, port):
        """Check if localhost port is open."""
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            s.settimeout(1.0)
            return s.connect_ex(('127.0.0.1', port)) == 0

    def setUp(self):
        """Initialize browser page and register console/page error listeners."""
        self.context = self.browser.new_context()

        # Short-circuit external analytics/font CDNs so tests are deterministic offline/under flaky CDN connections
        def handle_external_route(route):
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

        self.context.route("**/*", handle_external_route)
        self.page = self.context.new_page()

        # Track console errors
        self.console_errors = []
        self.page.on("pageerror", lambda err: self.console_errors.append(f"JS Uncaught Exception: {err}"))

        def handle_console(msg):
            if msg.type == "error":
                text = msg.text
                loc_url = (msg.location or {}).get("url", "")
                # Filter out expected validation errors triggered during the tests
                if "status of 422" in text or "Invalid city" in text:
                    return
                # Filter out transient third-party CDN network failures when not coming from localhost
                if loc_url and not loc_url.startswith("http://127.0.0.1") and not loc_url.startswith("http://localhost"):
                    return
                self.console_errors.append(f"Console ERROR: {text}")

        self.page.on("console", handle_console)

    def tearDown(self):
        """Close page and assert no console errors occurred during the test."""
        errors = list(self.console_errors)
        self.page.close()
        self.context.close()
        self.assertEqual(len(errors), 0, f"Found console/uncaught errors during test execution: {errors}")

    def test_ecommerce_ui_ux_flow(self):
        """Main integration test covering catalog, quiz, cart, shipping tier, and checkout validation."""
        
        print("\n--- Step 1: Navigating to Server & Verifying Catalog Rendering ---")
        self.page.goto("http://127.0.0.1:8080", wait_until="domcontentloaded")
        
        # Wait for catalog grid and cards to render
        self.page.wait_for_selector("#product-grid")
        self.page.wait_for_selector(".product-card")
        
        # Verify product cards are displayed
        product_cards = self.page.query_selector_all(".product-card")
        self.assertTrue(len(product_cards) > 0, "Product catalog failed to render any product cards.")
        print(f"[PASS] Catalog rendered successfully with {len(product_cards)} products.")

        print("\n--- Step 2: Scent Finder Quiz Flow ---")
        # Ensure start quiz button is visible and click it
        start_quiz_btn = self.page.locator("#start-quiz-btn")
        self.assertTrue(start_quiz_btn.is_visible(), "Start Quiz button is not visible.")
        start_quiz_btn.click()
        
        # Wait for modal to show
        self.page.wait_for_selector("#quiz-modal:not(.hidden)")
        print("[INFO] Quiz modal opened.")
        
        # Step 1: Occasion -> Evening
        self.page.wait_for_selector("#quiz-step-1:not(.hidden)")
        self.page.click("#quiz-step-1 button[data-value='evening']")
        
        # Step 2: Note Preferences -> Earthy
        self.page.wait_for_selector("#quiz-step-2:not(.hidden)")
        self.page.click("#quiz-step-2 button[data-value='earthy']")
        
        # Step 3: Intensity -> Beast Mode
        self.page.wait_for_selector("#quiz-step-3:not(.hidden)")
        self.page.click("#quiz-step-3 button[data-value='beast']")
        
        # Wait for Recommendation Result
        self.page.wait_for_selector("#quiz-result:not(.hidden)")
        print("[INFO] Quiz recommendation result loaded.")
        
        # Validate result card contains recommended item details
        result_card = self.page.locator("#quiz-result-card")
        self.assertTrue(result_card.is_visible(), "Quiz recommendation card not displayed.")
        
        recommended_title = result_card.locator("h4").inner_text()
        self.assertTrue(len(recommended_title) > 0, "Recommended perfume title is empty.")
        print(f"[PASS] Recommended item: '{recommended_title}'")
        
        # Add recommended item to the cart from the quiz
        add_to_cart_quiz_btn = result_card.locator("#quiz-add-to-cart")
        self.assertTrue(add_to_cart_quiz_btn.is_visible(), "Add to cart button from quiz is not visible.")
        add_to_cart_quiz_btn.click()
        
        # Modal should close
        self.page.wait_for_selector("#quiz-modal", state="hidden")
        print("[PASS] Added quiz recommended item to cart and closed modal.")

        print("\n--- Step 3: Shopping Cart Drawer Operations & Free Shipping Tier Validation ---")
        # The cart drawer should automatically open upon first add (after 200ms delay)
        self.page.wait_for_selector("#cart-drawer:not(.hidden)")
        print("[INFO] Cart drawer automatically opened.")
        
        # Test closing the cart drawer
        self.page.click("#cart-close")
        self.page.wait_for_selector("#cart-drawer", state="hidden")
        print("[INFO] Cart drawer closed successfully.")
        
        # Test opening the cart drawer manually
        self.page.click("#cart-toggle")
        self.page.wait_for_selector("#cart-drawer:not(.hidden)")
        print("[INFO] Cart drawer opened manually.")
        
        # Verify item added is present in cart
        cart_items = self.page.locator(".cart-item-row")
        self.assertEqual(cart_items.count(), 1, "Cart does not contain exactly 1 item.")
        cart_item_title = cart_items.first.locator("h4").inner_text()
        self.assertEqual(cart_item_title, recommended_title, "Cart item does not match recommended item.")
        
        # Check subtotal and progress bar for 1 item (should be under Rs. 5000)
        subtotal_text = self.page.locator("#cart-subtotal").inner_text()
        subtotal = int(subtotal_text.replace("Rs. ", "").replace(",", "").strip())
        print(f"[INFO] Current cart subtotal: Rs. {subtotal:,}")
        
        expected_width = min((subtotal / 5000.0) * 100.0, 100.0)
        progress_fill = self.page.locator("#shipping-progress-fill")
        style = progress_fill.get_attribute("style") or ""
        width_match = re.search(r'width:\s*([\d\.]+)%', style)
        self.assertTrue(width_match is not None, "Shipping progress bar width is not set.")
        actual_width = float(width_match.group(1))
        self.assertAlmostEqual(actual_width, expected_width, places=1)
        
        # Verify delivery fee and message for subtotal < 5000
        shipping_fee_text = self.page.locator("#cart-shipping").inner_text()
        self.assertEqual(shipping_fee_text, "Rs. 200", "Shipping fee should be Rs. 200 for orders under Rs. 5,000.")
        shipping_message = self.page.locator("#shipping-message").inner_text()
        self.assertIn(f"RS. {5000 - subtotal:,}", shipping_message.upper())
        print("[PASS] Free shipping progress bar and messages verified correctly for 1 item.")
        
        # Test updating item quantity (+1)
        cart_items.first.locator(".qty-plus").click()
        time.sleep(0.5) # Wait for UI state change
        qty_text = cart_items.first.locator("span.px-1").inner_text()
        self.assertEqual(qty_text, "2", "Item quantity did not increment to 2.")
        print("[INFO] Cart item quantity incremented to 2.")
        
        # Check subtotal and shipping tier transition (subtotal should now be >= 5000, e.g. at least 2 x 2800 = 5600)
        subtotal_text = self.page.locator("#cart-subtotal").inner_text()
        subtotal = int(subtotal_text.replace("Rs. ", "").replace(",", "").strip())
        self.assertTrue(subtotal >= 5000, f"Subtotal {subtotal} should be >= 5000 with 2 items.")
        
        # Verify shipping fee becomes FREE
        shipping_fee_text = self.page.locator("#cart-shipping").inner_text()
        self.assertEqual(shipping_fee_text, "FREE 🎉", "Shipping fee should be FREE for orders above Rs. 5,000.")
        shipping_message = self.page.locator("#shipping-message").inner_text()
        self.assertIn("UNLOCKED FREE DELIVERY", shipping_message.upper())
        
        style = progress_fill.get_attribute("style") or ""
        width_match = re.search(r'width:\s*([\d\.]+)%', style)
        self.assertEqual(float(width_match.group(1)), 100.0, "Progress bar should be 100% when threshold is met.")
        print("[PASS] Free shipping tier unlocked successfully: shipping fee is free, progress bar at 100%.")
        
        # Test decreasing quantity back to 1
        cart_items.first.locator(".qty-minus").click()
        time.sleep(0.5)
        qty_text = cart_items.first.locator("span.px-1").inner_text()
        self.assertEqual(qty_text, "1")
        print("[INFO] Cart item quantity decremented back to 1.")
        
        # Test removing item from cart
        cart_items.first.locator(".cart-item-remove").click()
        time.sleep(0.5)
        self.assertEqual(self.page.locator(".cart-item-row").count(), 0, "Cart is not empty after item removal.")
        self.assertTrue(self.page.locator("#cart-empty").is_visible(), "Cart empty state not visible.")
        print("[PASS] Added, updated, and deleted items successfully inside the cart drawer.")

        print("\n--- Step 4: Checkout Form Validation ---")
        # Close cart drawer to click catalog item
        if self.page.locator("#cart-drawer:not(.hidden)").is_visible():
            self.page.click("#cart-close")
            self.page.wait_for_selector("#cart-drawer", state="hidden")
            
        # Add a specific item from main catalog to cart (Aura Oud, ID 1)
        self.page.click("button.add-to-cart-btn[data-id='1']")
        self.page.wait_for_selector("#cart-drawer:not(.hidden)")
        
        # Proceed to Checkout
        self.page.click("#checkout-btn")
        self.page.wait_for_selector("#checkout-modal:not(.hidden)")
        print("[INFO] Checkout modal opened.")
        
        # Disable native browser validation so JS/Toast validation is triggered
        self.page.evaluate("document.getElementById('checkout-form').setAttribute('novalidate', 'true')")

        # A. Fill invalid Pakistani phone number
        self.page.fill("#checkout-name", "Test Customer")
        self.page.fill("#checkout-phone", "0421234567") # Starts with 042 (landline) instead of 03
        self.page.select_option("#checkout-province", "Punjab")
        self.page.wait_for_selector("#checkout-city:not([disabled])")
        self.page.select_option("#checkout-city", "Lahore")
        self.page.fill("#checkout-address", "123, Block C, Model Town")
        
        # Submit order
        self.page.click("#place-order-btn")
        
        # Assert toast error pops up
        self.page.wait_for_selector("#toast-container div:has-text('Invalid phone number')")
        toast_el = self.page.locator("#toast-container div:has-text('Invalid phone number')")
        toast_text = toast_el.inner_text()
        self.assertIn("Invalid phone number. Must be 11 digits starting with 03.", toast_text)
        print("[PASS] Invalid phone number blocked by frontend regex.")
        
        # Dismiss toast error
        toast_el.click()
        time.sleep(0.5)

        # B. Fill mismatched province and city pair
        # Update phone to valid format
        self.page.fill("#checkout-phone", "03001234567")
        # Change province to Sindh
        self.page.select_option("#checkout-province", "Sindh")
        self.page.wait_for_selector("#checkout-city:not([disabled])")
        
        # Inject city option 'Lahore' (which belongs to Punjab) into 'Sindh' province selection via script execution
        self.page.evaluate("""() => {
            const citySelect = document.getElementById('checkout-city');
            const opt = document.createElement('option');
            opt.value = 'Lahore';
            opt.text = 'Lahore';
            citySelect.appendChild(opt);
            citySelect.value = 'Lahore';
        }""")
        
        # Submit order
        self.page.click("#place-order-btn")
        
        # Assert server returns validation failure detail for province/city mismatch
        self.page.wait_for_selector("#toast-container div:has-text('Invalid city')")
        toast_el = self.page.locator("#toast-container div:has-text('Invalid city')")
        toast_text = toast_el.inner_text()
        self.assertIn("Invalid city", toast_text)
        print("[PASS] Mismatched province/city pair blocked by backend validation.")
        
        # Dismiss toast error
        toast_el.click()
        time.sleep(0.5)

        # C. Successful Checkout under Cash on Delivery (COD)
        # Select valid province-city combination (Punjab -> Lahore)
        self.page.select_option("#checkout-province", "Punjab")
        self.page.wait_for_selector("#checkout-city:not([disabled])")
        self.page.select_option("#checkout-city", "Lahore")
        
        # Submit valid order
        self.page.click("#place-order-btn")
        
        # Wait for Order Confirmation panel
        self.page.wait_for_selector("#order-confirmation:not(.hidden)", timeout=10000)
        
        ref_no = self.page.locator("#confirmation-ref-number").inner_text()
        self.assertTrue(ref_no.startswith("SCT-KHI-"), f"Order reference format invalid: {ref_no}")
        print(f"[PASS] Successful COD checkout completed. Order Reference: {ref_no}")
        
        # Close confirmation modal and clear cart
        self.page.click("#confirmation-done")
        self.page.wait_for_selector("#checkout-modal", state="hidden")
        print("[PASS] Form reset and order completed.")


if __name__ == "__main__":
    unittest.main()
