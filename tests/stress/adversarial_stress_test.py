"""
Scentice Adversarial, Input Validation, and Stress Test Suite
Empirically verifies the platform's robustness by attempting to break validation rules,
bypass volume/size limits, inject malicious payloads, and check behavior under concurrency.
"""

import os
import sys
import json
import time
import socket
import unittest
import subprocess
import concurrent.futures
from pathlib import Path

os.environ["NO_PROXY"] = "127.0.0.1,localhost"
os.environ["no_proxy"] = "127.0.0.1,localhost"

try:
    import requests
except ImportError:
    print("[ERROR] 'requests' library is required to run these tests.")
    sys.exit(1)

BASE_URL = "http://127.0.0.1:8080"
BACKEND_DIR = Path(__file__).resolve().parent.parent.parent / "backend"


def _build_test_server_env():
    env = os.environ.copy()
    env.setdefault("ENCRYPTION_KEY", "fS4J9_0hYV-8fS-1G_S4J9_0hYV-8fS-1G_S4J9_0hY=")
    env.setdefault("ADMIN_SECRET_KEY", "test-admin-secret-key-for-scentice-stress-tests-1234567890")
    env.setdefault("ADMIN_USERNAME", "admin")
    if not env.get("ADMIN_PASSWORD_HASH"):
        if str(BACKEND_DIR) not in sys.path:
            sys.path.insert(0, str(BACKEND_DIR))
        os.environ["ENCRYPTION_KEY"] = env["ENCRYPTION_KEY"]
        from security import hash_password
        env["ADMIN_PASSWORD_HASH"] = hash_password("TestAdminPassword123!")
    return env


def is_port_open(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(0.5)
        return s.connect_ex(('127.0.0.1', port)) == 0


class ScenticeAdversarialTestSuite(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        """Ensure server is running or spin it up."""
        cls.server_process = None
        cls.server_started_by_us = False
        
        if not is_port_open(8080):
            print("[INFO] Starting Scentice server in background...")
            root_dir = Path(__file__).resolve().parent.parent.parent
            cls.server_process = subprocess.Popen(
                [sys.executable, "main.py"],
                cwd=str(root_dir / "backend"),
                env=_build_test_server_env(),
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL
            )
            cls.server_started_by_us = True
            
            # Wait up to 10 seconds
            for i in range(20):
                if is_port_open(8080):
                    print("[INFO] Server started successfully on port 8080.")
                    break
                time.sleep(0.5)
            else:
                raise RuntimeError("Failed to start Scentice server.")
        else:
            print("[INFO] Scentice server is already running on port 8080.")

    @classmethod
    def tearDownClass(cls):
        """Stop server if started by us."""
        if cls.server_started_by_us and cls.server_process:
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
                except subprocess.TimeoutExpired:
                    cls.server_process.kill()
            try:
                cls.server_process.wait(timeout=5)
            except Exception:
                pass

    # -----------------------------------------------------------------------
    # 1. Volume and Size Limit Bypass Attempts
    # -----------------------------------------------------------------------
    
    def test_volume_limit_overflow_and_underflow(self):
        """Attempt to bypass checkout volume limits with boundary integers, negatives, and floats."""
        url = f"{BASE_URL}/api/orders"
        base_payload = {
            "customer_name": "Adversarial Tester",
            "phone": "03161744253",
            "province": "Punjab",
            "city": "Lahore",
            "address": "Gulberg III, Lahore",
            "payment_method": "COD",
        }

        # Case A: Integer overflow for qty (2147483648)
        payload = dict(base_payload)
        payload["items"] = [{"perfume_id": 1, "qty": 2147483648}]
        res = requests.post(url, json=payload)
        print(f"  - Large Integer Qty status: {res.status_code} (Expected 422)")
        self.assertEqual(res.status_code, 422)

        # Case B: Float quantity (e.g. 1.5)
        payload = dict(base_payload)
        payload["items"] = [{"perfume_id": 1, "qty": 1.5}]
        res = requests.post(url, json=payload)
        print(f"  - Float Qty status: {res.status_code} (Expected 422)")
        self.assertEqual(res.status_code, 422)

        # Case C: Negative quantity (-1)
        payload = dict(base_payload)
        payload["items"] = [{"perfume_id": 1, "qty": -1}]
        res = requests.post(url, json=payload)
        print(f"  - Negative Qty status: {res.status_code} (Expected 422)")
        self.assertEqual(res.status_code, 422)

        # Case D: Zero quantity (0)
        payload = dict(base_payload)
        payload["items"] = [{"perfume_id": 1, "qty": 0}]
        res = requests.post(url, json=payload)
        print(f"  - Zero Qty status: {res.status_code} (Expected 422)")
        self.assertEqual(res.status_code, 422)

        # Case E: Extremely high qty (e.g., 999999999999999999999999999)
        payload = dict(base_payload)
        payload["items"] = [{"perfume_id": 1, "qty": 999999999999999999999999999}]
        res = requests.post(url, json=payload)
        print(f"  - Extreme Integer Qty status: {res.status_code} (Expected 422)")
        self.assertEqual(res.status_code, 422)

    def test_request_body_size_limits(self):
        """Attempt to bypass request body size limit (> 1 MB) and verify HTTP 413."""
        print("[TEST] Sending Payload larger than 1 MB...")
        url = f"{BASE_URL}/api/orders"
        
        # Construct large address string (> 1.2 MB)
        large_address = "A" * (1024 * 1024 + 1000)
        
        payload = {
            "customer_name": "Size Limit Tester",
            "phone": "03161744253",
            "province": "Punjab",
            "city": "Lahore",
            "address": large_address,
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 1}]
        }
        
        res = requests.post(url, json=payload)
        print(f"  - Large Request Payload status: {res.status_code} (Expected 413)")
        self.assertEqual(res.status_code, 413)
        self.assertIn("Request body too large", res.text)

    # -----------------------------------------------------------------------
    # 2. Input Validation and Payload Injections
    # -----------------------------------------------------------------------
    
    def test_malformed_json_types(self):
        """Verify server response when json payload types are completely wrong."""
        url = f"{BASE_URL}/api/orders"

        # Case A: Passing items as string instead of list of dicts
        payload_str_items = {
            "customer_name": "Type Tester",
            "phone": "03161744253",
            "province": "Punjab",
            "city": "Lahore",
            "address": "Lahore Cantonment",
            "payment_method": "COD",
            "items": "not a list"
        }
        res = requests.post(url, json=payload_str_items)
        print(f"  - Items as String status: {res.status_code} (Expected 422)")
        self.assertEqual(res.status_code, 422)

        # Case B: Malformed JSON syntax (unclosed braces)
        headers = {"Content-Type": "application/json"}
        bad_json = '{"customer_name": "Bad JSON", "phone": "03161744253"'
        res = requests.post(url, data=bad_json, headers=headers)
        print(f"  - Malformed JSON status: {res.status_code} (Expected 400 or 422)")
        # FastAPI yields 400 Bad Request for invalid JSON parsing
        self.assertIn(res.status_code, (400, 422))

    def test_phone_validation_bypass_attempts(self):
        """Attempt to bypass Pakistani phone format requirements."""
        url = f"{BASE_URL}/api/orders"
        base_payload = {
            "customer_name": "Phone Tester",
            "province": "Punjab",
            "city": "Lahore",
            "address": "Lahore Cantonment",
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 1}]
        }

        bad_phones = [
            "0300123456",        # 10 digits
            "030012345678",      # 12 digits
            "04201234567",       # Starts with 042 (landline) instead of 03
            "03aa1234567",       # Non-numeric
            "+923001234567",     # Country code prefix
            "3001234567",        # Missing leading zero
            " 03001234567 ",     # Leading/trailing whitespace
        ]

        for bp in bad_phones:
            payload = dict(base_payload)
            payload["phone"] = bp
            res = requests.post(url, json=payload)
            print(f"  - Bad Phone '{bp}' status: {res.status_code} (Expected 422)")
            self.assertEqual(res.status_code, 422)

    def test_address_and_name_injection_sanitization(self):
        """Verify XSS and injection payloads in name/address are sanitized or blocked without server exceptions."""
        url = f"{BASE_URL}/api/orders"
        payload = {
            "customer_name": "<script src='http://attackers.site/malicious.js'></script>John",
            "phone": "03161744253",
            "province": "Punjab",
            "city": "Lahore",
            "address": "House 10 <img src=x onerror=alert(1)> Cantonment",
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 1}]
        }
        res = requests.post(url, json=payload)
        self.assertEqual(res.status_code, 200)
        data = res.json()
        print(f"  - Injected Name response: {data['customer_name']}")
        self.assertNotIn("<script", data["customer_name"])
        self.assertNotIn("src=", data["customer_name"])

    # -----------------------------------------------------------------------
    # 3. Unauthenticated Administrative Endpoints & Token Fuzzing
    # -----------------------------------------------------------------------
    
    def test_admin_endpoints_protection(self):
        """Attempt to access admin and protected CMS endpoints with forged cookies and Bearer headers."""
        admin_get_urls = [
            f"{BASE_URL}/api/admin/dashboard",
            f"{BASE_URL}/api/admin/me",
            f"{BASE_URL}/api/admin/orders",
            f"{BASE_URL}/api/admin/perfumes",
            f"{BASE_URL}/api/admin/collections",
        ]

        fuzz_values = [
            "invalid_token_value_here",
            "admin' OR '1'='1",
            "",
            "gAAAAAB...",
            "admin:2000000000:tamperedsignature",
        ]

        for endpoint in admin_get_urls:
            # Case A: Request without cookie or Authorization header
            res = requests.get(endpoint)
            self.assertEqual(res.status_code, 401)

            # Case B: Request with fuzzed session cookies and legacy Bearer headers
            for val in fuzz_values:
                res_cookie = requests.get(endpoint, cookies={"scentice_admin_session": val})
                self.assertEqual(res_cookie.status_code, 401)

                res_bearer = requests.get(endpoint, headers={"Authorization": f"Bearer {val}"})
                self.assertEqual(res_bearer.status_code, 401)

        # Case C: Protected CMS layout mutation endpoints must reject unauthenticated/forged requests
        layout_payload = {"route": "/", "page": {"title": "Hacked"}, "components": []}
        for method in (requests.post, requests.put):
            self.assertEqual(method(f"{BASE_URL}/api/layout", json=layout_payload).status_code, 401)
            for val in fuzz_values:
                self.assertEqual(
                    method(
                        f"{BASE_URL}/api/layout",
                        json=layout_payload,
                        cookies={"scentice_admin_session": val},
                    ).status_code,
                    401,
                )

    # -----------------------------------------------------------------------
    # 4. Stress and Concurrency Tests (DB Locks & Rate Limiter)
    # -----------------------------------------------------------------------
    
    def test_concurrent_reviews_stress(self):
        """Test API reviews submittal under concurrent execution (checking for DB locks/crashes)."""
        print("[TEST] Running 15 Concurrent Review Submissions...")
        url = f"{BASE_URL}/api/perfumes/1/reviews"
        
        # Review creation has rate limiter of 5/minute.
        # So we expect either 200 OK (up to limit) or 429 Too Many Requests.
        # We must NOT get any 500 Internal Server Errors.
        
        payload = {
            "customer_name": "Stress Reviewer",
            "rating": 5,
            "comment": "Wow, this fragrance is outstanding!"
        }

        def make_review_request(i):
            item_payload = dict(payload)
            item_payload["customer_name"] = f"Reviewer {i}"
            try:
                res = requests.post(url, json=item_payload, timeout=5)
                return res.status_code, res.text
            except Exception as e:
                return 0, str(e)

        num_requests = 15
        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as executor:
            futures = [executor.submit(make_review_request, i) for i in range(num_requests)]
            results = [f.result() for f in concurrent.futures.as_completed(futures)]

        success_count = sum(1 for status, _ in results if status == 200)
        rate_limited_count = sum(1 for status, _ in results if status == 429)
        failed_count = sum(1 for status, _ in results if status not in (200, 429))

        print(f"  - Total Dispatched: {num_requests} review submits")
        print(f"  - Successful (200): {success_count}")
        print(f"  - Rate Limited (429): {rate_limited_count}")
        print(f"  - Hard Failures (500/Err): {failed_count}")

        self.assertEqual(failed_count, 0, f"Expected 0 server crashes/timeouts, but got {failed_count} failures.")

    def test_concurrent_verify_order_stresstest(self):
        """Stress checkouts lookup endpoint with concurrent invalid lookup codes."""
        print("[TEST] Running 40 Concurrent Order Verification Lookups...")
        
        def make_lookup_request(i):
            url = f"{BASE_URL}/api/orders/verify/SCT-KHI-FAKE{i}"
            try:
                res = requests.get(url, timeout=5)
                return res.status_code
            except Exception:
                return 0

        num_requests = 40
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
            futures = [executor.submit(make_lookup_request, i) for i in range(num_requests)]
            results = [f.result() for f in concurrent.futures.as_completed(futures)]

        not_found_count = sum(1 for status in results if status == 404)
        rate_limited_count = sum(1 for status in results if status == 429)
        failed_count = sum(1 for status in results if status not in (404, 429))

        print(f"  - Total Lookups: {num_requests}")
        print(f"  - Not Found (404): {not_found_count}")
        print(f"  - Rate Limited (429): {rate_limited_count}")
        print(f"  - Unexpected Status/Exception: {failed_count}")

        self.assertEqual(failed_count, 0, f"Expected no server exceptions (500s), but got {failed_count} failures.")


if __name__ == "__main__":
    unittest.main()
