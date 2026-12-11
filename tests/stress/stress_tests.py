"""
Scentice Stress, Boundary, and Adversarial Audit Test Suite
Executes empirical challenges against Scentice API endpoints under load
and validates boundary limits and input sanitization correctness.
"""

import os
import sys
import time
import json
import unittest
import concurrent.futures
from pathlib import Path

os.environ["NO_PROXY"] = "127.0.0.1,localhost"
os.environ["no_proxy"] = "127.0.0.1,localhost"

try:
    import requests
except ImportError:
    print("[ERROR] 'requests' library is required to run stress tests.")
    sys.exit(1)

BASE_URL = "http://127.0.0.1:8080"


class ScenticeStressTestSuite(unittest.TestCase):

    @classmethod
    def setUpClass(cls):
        """Verify the server is running on port 8080."""
        try:
            res = requests.get(f"{BASE_URL}/api/perfumes", timeout=3)
            cls.server_running = (res.status_code == 200)
        except requests.exceptions.ConnectionError:
            cls.server_running = False

        if not cls.server_running:
            raise unittest.SkipTest(
                f"[SKIP] FastAPI backend is not running on {BASE_URL}. "
                f"Please start the server first before running the stress tests."
            )

    def test_catalog_concurrency_stress(self):
        """Test API Catalog performance and robustness under 50 concurrent requests."""
        print("\n[STRESS] Running 50 Concurrent Catalog Queries...")
        url = f"{BASE_URL}/api/perfumes"
        
        def make_request():
            try:
                start = time.perf_counter()
                res = requests.get(url, timeout=5)
                end = time.perf_counter()
                return res.status_code, end - start
            except Exception as e:
                return 0, str(e)

        num_requests = 50
        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as executor:
            futures = [executor.submit(make_request) for _ in range(num_requests)]
            results = [f.result() for f in concurrent.futures.as_completed(futures)]

        success_count = sum(1 for status, _ in results if status == 200)
        rate_limited_count = sum(1 for status, _ in results if status == 429)
        failed_count = sum(1 for status, _ in results if status not in (200, 429))
        
        latencies = [lat for status, lat in results if isinstance(lat, float)]
        avg_latency = sum(latencies) / len(latencies) if latencies else 0

        print(f"  - Dispatched: {num_requests} requests")
        print(f"  - Successful (HTTP 200): {success_count}")
        print(f"  - Rate Limited (HTTP 429): {rate_limited_count}")
        print(f"  - Failed (Other/Exception): {failed_count}")
        print(f"  - Avg Latency: {avg_latency:.4f}s")
        
        # Verify that we either get 200 OK or 429 Too Many Requests (graceful rate limiting).
        # We should NOT get any 500 Internal Server Errors or connection dropouts.
        self.assertEqual(failed_count, 0, f"Expected 0 failed requests, but got {failed_count} failures.")

    def test_checkout_concurrency_stress(self):
        """Test API Checkout writing safety and locking behaviors under concurrent write requests."""
        print("\n[STRESS] Running 10 Concurrent Checkout Operations...")
        url = f"{BASE_URL}/api/orders"
        
        payload = {
            "customer_name": "Concurrent Customer",
            "phone": "03009999999",
            "province": "Punjab",
            "city": "Lahore",
            "address": "Gulberg Main Boulevard, House 4",
            "payment_method": "COD",
            "items": [{"perfume_id": 1, "qty": 1}]
        }

        def make_checkout_request(i):
            # Slightly change customer name to trace
            item_payload = dict(payload)
            item_payload["customer_name"] = f"Concurrent Cust {i}"
            try:
                start = time.perf_counter()
                res = requests.post(url, json=item_payload, timeout=5)
                end = time.perf_counter()
                return res.status_code, res.text, end - start
            except Exception as e:
                return 0, str(e), 0.0

        num_requests = 10
        with concurrent.futures.ThreadPoolExecutor(max_workers=5) as executor:
            futures = [executor.submit(make_checkout_request, i) for i in range(num_requests)]
            results = [f.result() for f in concurrent.futures.as_completed(futures)]

        success_count = sum(1 for status, _, _ in results if status == 200)
        rate_limited_count = sum(1 for status, _, _ in results if status == 429)
        failed_count = sum(1 for status, _, _ in results if status not in (200, 429))

        print(f"  - Dispatched: {num_requests} checkout requests")
        print(f"  - Successful (HTTP 200): {success_count}")
        print(f"  - Rate Limited (HTTP 429): {rate_limited_count}")
        print(f"  - Failed (Other/Exception): {failed_count}")
        
        if failed_count > 0:
            print("    * Sample failed response:")
            for status, text, _ in results:
                if status not in (200, 429):
                    print(f"      [Status {status}] {text[:200]}")
                    break
        
        # SQLite should handle concurrent requests without throwing 500 errors.
        # Under high lock conditions, slowapi may limit it, or we may get 200.
        self.assertEqual(failed_count, 0, f"Expected 0 hard failures (500s or timeouts), but got {failed_count}.")

    def test_boundary_order_volume_caps(self):
        """Verify boundary validations for order item quantities."""
        print("\n[BOUNDARY] Testing Order Volume Caps and Quantities...")
        url = f"{BASE_URL}/api/orders"
        
        base_payload = {
            "customer_name": "Boundary Tester",
            "phone": "03161744253",
            "province": "Sindh",
            "city": "Karachi",
            "address": "DHA Phase 2, Karachi",
            "payment_method": "COD",
        }

        # Case A: Qty = 11 (exceeds 10-bottle cap)
        payload_11 = dict(base_payload)
        payload_11["items"] = [{"perfume_id": 1, "qty": 11}]
        res = requests.post(url, json=payload_11)
        print(f"  - Qty 11 Checkout Status: {res.status_code} (Expected 422)")
        self.assertEqual(res.status_code, 422)

        # Case B: Qty = 0 (invalid quantity)
        payload_0 = dict(base_payload)
        payload_0["items"] = [{"perfume_id": 1, "qty": 0}]
        res = requests.post(url, json=payload_0)
        print(f"  - Qty 0 Checkout Status: {res.status_code} (Expected 422)")
        self.assertEqual(res.status_code, 422)

        # Case C: Qty = -5 (negative quantity)
        payload_neg = dict(base_payload)
        payload_neg["items"] = [{"perfume_id": 1, "qty": -5}]
        res = requests.post(url, json=payload_neg)
        print(f"  - Qty -5 Checkout Status: {res.status_code} (Expected 422)")
        self.assertEqual(res.status_code, 422)

        # Case D: Empty items list
        payload_empty = dict(base_payload)
        payload_empty["items"] = []
        res = requests.post(url, json=payload_empty)
        print(f"  - Empty Items Checkout Status: {res.status_code} (Expected 422)")
        self.assertEqual(res.status_code, 422)

        # Case E: Multi-item quantity exceeding cap (6 + 5 = 11)
        payload_multi = dict(base_payload)
        payload_multi["items"] = [
            {"perfume_id": 1, "qty": 6},
            {"perfume_id": 2, "qty": 5}
        ]
        res = requests.post(url, json=payload_multi)
        print(f"  - Multi-item (Total Qty 11) Checkout Status: {res.status_code} (Expected 422)")
        self.assertEqual(res.status_code, 422)

    def test_adversarial_injections_and_sanitization(self):
        """Verify the resilience against injection attacks (SQL Injection / Path Traversal)."""
        print("\n[ADVERSARIAL] Testing Injections and Path Traversal...")
        
        # Case A: SQL Injection on Verify Order status
        sqli_refs = [
            "' OR '1'='1",
            "SCT-KHI-'; DROP TABLE orders; --",
            "1 UNION SELECT null, null, null, null, null, null, null, null, null, null"
        ]
        for ref in sqli_refs:
            res = requests.get(f"{BASE_URL}/api/orders/verify/{ref}")
            print(f"  - SQLi payload [{ref}] verification response code: {res.status_code} (Expected 404)")
            self.assertEqual(res.status_code, 404)

        # Case B: Path Traversal on Verify Order status
        traversal_ref = "../../../../../etc/passwd"
        res = requests.get(f"{BASE_URL}/api/orders/verify/{traversal_ref}")
        print(f"  - Path Traversal payload verification response code: {res.status_code} (Expected 404)")
        self.assertEqual(res.status_code, 404)

        # Case C: Path Traversal on Static Files (checking if FastAPI's StaticFiles blocks parent path navigation)
        # Scentice mounts static files under /css, /js, and /static/images.
        # Let's request /static/images/../main.py or /static/images/../../backend/main.py
        static_traversals = [
            "/static/images/../../backend/main.py",
            "/css/../../backend/main.py"
        ]
        for path in static_traversals:
            res = requests.get(f"{BASE_URL}{path}")
            print(f"  - Static Traversal [{path}] response: {res.status_code} (Expected 404 or 400)")
            # FastAPI's StaticFiles detects traversal attempts and typically returns 404 or 400
            self.assertIn(res.status_code, (404, 400))

    def test_admin_authentication_and_tampering(self):
        """Verify admin and CMS write routes reject missing, tampered, expired cookies and Bearer headers."""
        print("\n[SECURITY] Testing Admin Cookie Auth Protection and Token Tampering...")
        import base64

        protected_gets = [
            f"{BASE_URL}/api/admin/dashboard",
            f"{BASE_URL}/api/admin/me",
        ]
        for url in protected_gets:
            # Case A: No cookie or header
            res = requests.get(url)
            print(f"  - No Auth Cookie ({url}) Status: {res.status_code} (Expected 401)")
            self.assertEqual(res.status_code, 401)

            # Case B: Empty session cookie
            res = requests.get(url, cookies={"scentice_admin_session": ""})
            self.assertEqual(res.status_code, 401)

            # Case C: Tampered session cookie
            fake_token_payload = "admin:2000000000:tamperedsignature123"
            fake_token = base64.urlsafe_b64encode(fake_token_payload.encode()).decode().rstrip("=")
            res = requests.get(url, cookies={"scentice_admin_session": fake_token})
            print(f"  - Tampered Cookie ({url}) Status: {res.status_code} (Expected 401)")
            self.assertEqual(res.status_code, 401)

            # Case D: Expired session cookie
            past_time = int(time.time()) - 1000
            expired_token_payload = f"admin:{past_time}:validadminhashsignature"
            expired_token = base64.urlsafe_b64encode(expired_token_payload.encode()).decode().rstrip("=")
            res = requests.get(url, cookies={"scentice_admin_session": expired_token})
            self.assertEqual(res.status_code, 401)

            # Case E: Legacy Bearer header rejected
            res = requests.get(url, headers={"Authorization": f"Bearer {fake_token}"})
            self.assertEqual(res.status_code, 401)

        # Case F: POST/PUT /api/layout protected by require_admin cookie
        layout_payload = {"route": "/", "page": {"title": "Tampered"}, "components": []}
        for method in (requests.post, requests.put):
            self.assertEqual(method(f"{BASE_URL}/api/layout", json=layout_payload).status_code, 401)
            self.assertEqual(
                method(
                    f"{BASE_URL}/api/layout",
                    json=layout_payload,
                    cookies={"scentice_admin_session": fake_token},
                ).status_code,
                401,
            )


if __name__ == "__main__":
    unittest.main()
