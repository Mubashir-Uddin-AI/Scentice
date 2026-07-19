# Scentice QA & Security Validation Audit Report

This report summarizes the execution, coverage, and outcomes of the comprehensive QA and security verification suite for the Scentice e-commerce platform.

---

## 1. Test Execution Summary

A total of **20 integration and unit tests** were executed across the Backend, Frontend, and Security validation layers. All tests passed successfully.

| Test Category | Total Run | Passed | Failed | Status |
| :--- | :---: | :---: | :---: | :---: |
| **Backend API (Unit/Integration)** | 15 | 15 | 0 | **PASS** |
| **Frontend UI/UX (Playwright)** | 1 | 1 | 0 | **PASS** |
| **Security Compliance (Pen-Tests)** | 4 | 4 | 0 | **PASS** |
| **Total** | **20** | **20** | **0** | **PASS** |

---

## 2. Detailed Test Cases and Results

### A. Backend API Tests (`backend/test_suite.py`)
- **`test_get_perfumes_catalog`** (PASS): Verifies retrieving the full perfume catalog.
- **`test_get_perfumes_filtered`** (PASS): Verifies filtering catalog by scent group.
- **`test_get_provinces`** (PASS): Verifies retrieving Pakistani province-city mapping dictionary.
- **`test_successful_checkout_cod`** (PASS): Verifies successful checkout under Cash on Delivery.
- **`test_successful_checkout_wallet_with_txid`** (PASS): Verifies successful checkout under mobile wallets (EasyPaisa) with Transaction ID.
- **`test_checkout_invalid_phone`** (PASS): Verifies rejection of invalid phone numbers (e.g. landlines).
- **`test_checkout_missing_txid_for_wallet`** (PASS): Verifies rejection of wallet checkout when TxID is missing.
- **`test_checkout_invalid_province_city_combination`** (PASS): Verifies rejection of mismatched province and city pairs.
- **`test_checkout_volume_cap_exceeded`** (PASS): Verifies order rejection when total quantity exceeds 10 bottles.
- **`test_pii_encryption_in_database`** (PASS): Verifies that phone number and address are stored as encrypted ciphertexts.
- **`test_xss_input_sanitization`** (PASS): Verifies XSS payloads in name/address are cleaned prior to storage.
- **`test_security_headers`** (PASS): Verifies strict headers (CSP, X-Frame-Options, STS, nosniff, Server name) are sent on API calls.
- **`test_get_shipping_info`** (PASS): Verifies correctness of `/api/shipping-info` rate and threshold metadata. *(Newly Added)*
- **`test_verify_order_status`** (PASS): Verifies order lookup status using generated valid references. *(Newly Added)*
- **`test_request_body_size_limit_exceeded`** (PASS): Verifies that POST request bodies > 1 MB trigger a `413 Request Entity Too Large` error. *(Newly Added)*

### B. Frontend UI/UX Tests (`backend/frontend_test.py`)
- **`test_ecommerce_ui_ux_flow`** (PASS): End-to-end integration test validating:
  - Catalog rendering.
  - Interactive multi-step Scent Finder Quiz and recommendation cards.
  - Cart drawer quantity updates, subtotal changes, and free shipping threshold indicator bar logic.
  - Form validation error toasts (phone, city-province matching).
  - COD checkout flow leading to success screen and valid order reference extraction.

### C. Security Compliance Tests (`scratch/security_test.py`)
- **`run_xss_sanitization_test` (TEST 1)** (PASS): Checks HTML/script removal on the live server.
- **`run_price_tampering_test` (TEST 2)** (PASS): Checks that the backend ignores client-submitted price totals and computes order pricing strictly from database-seeded product prices.
- **`run_db_encryption_audit` (TEST 3)** (PASS): Verifies Fernet AES-256 database column encryption of customer PII.
- **`run_rate_limiting_test` (TEST 4)** (PASS): Confirms that client requests exceeding the rate limit are blocked via `429 Too Many Requests`.

---

## 3. Discovered Issues & Resolved Discrepancies

During development and testing, several high-impact discrepancies were identified and fixed:

1. **Database Path Resolution Discrepancy**:
   - *Issue*: `scratch/security_test.py` was looking for the SQLite database `scentice.db` in the workspace root first, then falling back to `backend/scentice.db`. However, the server runs with the `backend` folder as its context, creating/writing to `backend/scentice.db`. Stale root databases caused the test to inspect stale customer orders (or fail to find the database), leading to incorrect or false-negative security results.
   - *Fix*: Modified path checking to search for `backend/scentice.db` first. Additionally, the test runner deletes any root `scentice.db` prior to running to ensure no stale data is accidentally loaded.

2. **Rate Limiting Interference during Integration Runs**:
   - *Issue*: The security test suite triggers rate limiting on the localhost (`127.0.0.1`) interface by sending rapid catalog requests. If executed before frontend Playwright tests, the subsequent frontend tests would fail to fetch the product catalog, resulting in a 30s timeout and test failure.
   - *Fix*: Optimized the automated runner to (a) terminate any prior server instances to clear in-memory rate limit records, and (b) execute backend and frontend tests before running the security rate-limiting pen-test.

3. **Gaps in Backend Test Suite Coverage**:
   - *Issue*: Core components such as shipping rate fetch, order status verification lookup, and request body size restriction lacked unit test cover.
   - *Fix*: Integrated detailed tests for `/api/shipping-info`, `/api/orders/verify/{ref}`, and request size capping (> 1 MB payloads) in `backend/test_suite.py`.

4. **Database Lock & Isolation Conflict Resolution**:
   - *Issue*: During sequential unit test runs, SQLite database locks and DDL/table recreation collisions occurred on Windows due to drop/create tables running during each test's `setUp` and `tearDown`.
   - *Fix*: Refactored the test database lifecycle in `backend/test_suite.py`. Setup and teardown of the schema (DDL operations `create_all` and `drop_all`) were moved to `setUpClass` and `tearDownClass`, executing exactly once per suite execution. Individual tests in `setUp` now perform session-based row deletion (`delete()`) and re-seed records, which is extremely fast and entirely prevents SQLite file locking conflicts on Windows.

5. **Route-Specific Rate Limiting**:
   - *Issue*: Core checkout and verification endpoints lacked customized rate limits to prevent brute-forcing and denial-of-service abuse.
   - *Fix*: Applied route-specific SlowAPI rate limits to crucial routes in `backend/routes/orders.py`: `@limiter.limit("5/minute")` for checkout (`POST /api/orders`), `@limiter.limit("10/minute")` for status lookup (`GET /api/orders/verify/{reference_id}`), and `@limiter.limit("20/minute")` for shipping info queries (`GET /api/shipping-info`). Testing-mode safety was implemented by disabling rate limits when `SCENTICE_ENV == "testing"` to prevent unit test failures from hitting the rate limit.

6. **Hardened Request Body Size Limit Tracking**:
   - *Issue*: Standard content-length validation could be bypassed using chunked encoding or requests with missing `Content-Length` headers, allowing large payloads to exhaust server memory.
   - *Fix*: Refactored the `limit_request_body` middleware in `backend/main.py` to intercept the low-level ASGI `receive` channel. The middleware now dynamically tracks and sums the actual read bytes during content streaming, raising a `ValueError` immediately if the total read bytes exceed the 1 MB threshold, and returning a structured 413 JSON response.

---

## 4. Security Posture Assessment & Recommendations

### Current Posture
Scentice demonstrates a highly robust security posture:
- **Zero PII Exposure**: Addresses and phone numbers are encrypted with AES-256 (Fernet) at the application layer before hitting the database.
- **Input Sanitization**: Strong bleaching of script tags and iframes prevents XSS.
- **No Client Trust**: Prices are fully recalculated from the database during order processing.
- **DDoS/Memory Exhaustion Safeguards**: The 1 MB body size ceiling prevents heap exhaustion, and the API rate limiter prevents abusive crawling or brute-forcing.

### Recommendations
1. **Database Encryption Key Management**: Keep `ENCRYPTION_KEY` isolated to secure environment variables, never hardcoded in `.env` files checked into source control.
2. **Database Engine**: Transition from SQLite to PostgreSQL for production environments to enable robust transactional isolation and dedicated database access roles.
3. **WAF and Rate Limiting Policies**: For distributed attacks, rely on reverse-proxy level rate limiting (e.g. Cloudflare or Nginx) alongside backend application limits.
