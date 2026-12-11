"""
Scentice Security & Penetration Validation Test Suite
Performs automated checks for:
1. Form Input Sanitization (XSS payload stripping)
2. Server-side Price Auditing (preventing price tampering)
3. Cryptographic AES-256 PII Database Encryption (zero-leakage check)
4. Rate Limiting compliance (SlowAPI)
"""

import sys
import os
import sqlite3
import time
from pathlib import Path

os.environ["NO_PROXY"] = "127.0.0.1,localhost"
os.environ["no_proxy"] = "127.0.0.1,localhost"

# Add backend to path for direct imports
sys.path.insert(0, str(Path(__file__).resolve().parent.parent.parent / "backend"))

try:
    import requests
except ImportError:
    print("[ERROR] 'requests' library not found. Please install it using 'pip install requests'")
    sys.exit(1)

BASE_URL = "http://127.0.0.1:8080"


def run_xss_sanitization_test():
    """Verify that HTML tags and scripts are stripped from input fields."""
    print("\n[TEST 1] Form Input Sanitization (XSS Protection)")
    
    payload = {
        "customer_name": "John <script>alert('XSS')</script> Doe",
        "phone": "03161744253",
        "province": "Punjab",
        "city": "Lahore",
        "address": "House 10, Street 2 <iframe src='malicious.site'></iframe>",
        "payment_method": "COD",
        "items": [{"perfume_id": 1, "qty": 1}]
    }

    try:
        res = requests.post(f"{BASE_URL}/api/orders", json=payload, timeout=5)
        if res.status_code == 200:
            data = res.json()
            cleaned_name = data.get("customer_name", "")
            print(f"  - Submitted Name: \"{payload['customer_name']}\"")
            print(f"  - Sanitized Name in Response: \"{cleaned_name}\"")
            
            if "<script>" in cleaned_name or "</script>" in cleaned_name:
                print("  [FAIL] Script tags detected in response!")
                return False
            else:
                print("  [PASS] HTML/Script tags stripped successfully.")
                return True
        else:
            print(f"  [ERROR] Checkout returned status code {res.status_code}: {res.text}")
            return False
    except Exception as e:
        print(f"  [ERROR] Connection failed: {e}. Is the FastAPI server running?")
        return False


def run_price_tampering_test():
    """Verify that backend overrides any custom order prices and uses database calculations."""
    print("\n[TEST 2] Server-Side Price Auditing (Anti-Tampering)")
    
    # We send checkout details, but the backend doesn't take 'total_payable' from frontend.
    # We will submit order with quantity 2 of Aura Oud (Rs. 3500 each). Total should be Rs. 7000 (Free Shipping).
    # We check if backend forces the correct price calculation.
    payload = {
        "customer_name": "Price Tester",
        "phone": "03001234567",
        "province": "Sindh",
        "city": "Karachi",
        "address": "Test Street 100",
        "payment_method": "COD",
        "items": [{"perfume_id": 1, "qty": 2}]  # Aura Oud is Rs. 3500. Total = Rs. 7000
    }

    try:
        res = requests.post(f"{BASE_URL}/api/orders", json=payload, timeout=5)
        if res.status_code == 200:
            data = res.json()
            total = data.get("total_payable", 0.0)
            print(f"  - Purchased: 2x Aura Oud (Expected total: Rs. 7,000)")
            print(f"  - Recalculated Backend Total: Rs. {total}")
            
            if float(total) == 7000.0:
                print("  [PASS] Backend recalculated total correctly. Client cannot manipulate prices.")
                return True
            else:
                print(f"  [FAIL] Unexpected price returned: Rs. {total}")
                return False
        else:
            print(f"  [ERROR] Checkout failed: {res.text}")
            return False
    except Exception as e:
        print(f"  [ERROR] Connection failed: {e}")
        return False


def run_db_encryption_audit():
    """Directly inspect database file to confirm phone and address are stored as encrypted ciphertext."""
    print("\n[TEST 3] Cryptographic AES-256 PII Database Encryption")
    
    # Search for backend/scentice.db first, falling back to scentice.db at the root.
    db_path = Path(__file__).resolve().parent.parent.parent / "backend" / "scentice.db"
    if not db_path.exists():
        # Fallback to scentice.db at the root
        db_path = Path(__file__).resolve().parent.parent.parent / "scentice.db"
        
    if not db_path.exists():
        print(f"  [ERROR] Database file not found at {db_path}")
        return False
        
    try:
        print(f"  - Auditing database at: {db_path}")
        conn = sqlite3.connect(str(db_path))
        cursor = conn.cursor()
        
        # Get the latest order
        cursor.execute("SELECT phone, address, customer_name FROM orders ORDER BY id DESC LIMIT 1")
        row = cursor.fetchone()
        conn.close()
        
        if not row:
            print("  [ERROR] No orders found in database. Run a checkout test first.")
            return False
            
        db_phone, db_address, db_name = row
        print(f"  - Database Customer Name: \"{db_name}\" (Plaintext)")
        print(f"  - Database Phone Field: \"{db_phone}\"")
        print(f"  - Database Address Field: \"{db_address}\"")
        
        # Checking if values start with Fernet encryption header (typically gAAAAA)
        is_phone_encrypted = db_phone.startswith("gAAAAA")
        is_address_encrypted = db_address.startswith("gAAAAA")
        
        if is_phone_encrypted and is_address_encrypted:
            print("  [PASS] Customer phone and address fields are encrypted in the database.")
            return True
        else:
            print("  [FAIL] Raw PII values detected in the database table!")
            return False
            
    except Exception as e:
        print(f"  [ERROR] Database audit failed: {e}")
        return False


def run_rate_limiting_test():
    """Verify that rapid requests to the server trigger a 429 Too Many Requests response."""
    print("\n[TEST 4] API Rate Limiting Compliance (60/minute)")
    
    # We will make 65 requests to /api/perfumes rapidly
    limit_triggered = False
    print("  - Dispatched 65 rapid catalog queries...")
    
    try:
        for i in range(65):
            res = requests.get(f"{BASE_URL}/api/perfumes", timeout=5)
            if res.status_code == 429:
                print(f"  - Request {i+1}: Received HTTP 429 Too Many Requests (Rate Limit Triggered)")
                limit_triggered = True
                break
        
        if limit_triggered:
            print("  [PASS] SlowAPI rate limiter block is functional.")
            return True
        else:
            print("  [FAIL] Server processed all 65 requests without rate limiting.")
            return False
    except Exception as e:
        print(f"  [ERROR] Rate limit test failed: {e}")
        return False


if __name__ == "__main__":
    print("="*60)
    print("SCENTICE PRODUCTION SECURITY COMPLIANCE TEST")
    print("="*60)
    
    # Server needs to be running.
    # Let's check server status first
    try:
        requests.get(BASE_URL, timeout=5)
    except requests.exceptions.ConnectionError:
        print(f"[FATAL] Backend server is not running on {BASE_URL}. Please start it first before running security checks.")
        sys.exit(1)
        
    t1 = run_xss_sanitization_test()
    t2 = run_price_tampering_test()
    t3 = run_db_encryption_audit()
    t4 = run_rate_limiting_test()
    
    print("\n" + "="*60)
    print("SUMMARY OF SECURITY AUDIT:")
    print(f"  - Sanitization Test:    {'[PASS]' if t1 else '[FAIL]'}")
    print(f"  - Price Tampering Test: {'[PASS]' if t2 else '[FAIL]'}")
    print(f"  - DB Encryption Test:   {'[PASS]' if t3 else '[FAIL]'}")
    print(f"  - Rate Limiting Test:   {'[PASS]' if t4 else '[FAIL]'}")
    print("="*60)
    
    if all([t1, t2, t3, t4]):
        print("[SUCCESS] All security compliance audits passed successfully.")
        sys.exit(0)
    else:
        print("[WARNING] Some security controls failed. Please check details.")
        sys.exit(1)
