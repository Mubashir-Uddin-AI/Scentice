"""
Scentice Unified Automated Test Runner
Manages server lifecycle, cleans up root scentice.db, executes all test suites,
and reports pass/fail summary.
"""

import os
import sys
import time
import socket
import subprocess
from pathlib import Path


def is_port_open(port):
    """Check if localhost port is open."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(1.0)
        return s.connect_ex(('127.0.0.1', port)) == 0


def kill_process_on_port(port):
    """Find and kill any process listening on the specified port (Windows specific)."""
    if sys.platform.startswith('win'):
        try:
            # Find the PID using netstat
            output = subprocess.check_output(f"netstat -ano | findstr :{port}", shell=True).decode()
            lines = output.strip().split('\n')
            pids = set()
            for line in lines:
                parts = line.strip().split()
                # netstat output parts: Proto, Local Address, Foreign Address, State, PID
                if len(parts) >= 5 and parts[1].endswith(f":{port}"):
                    pids.add(parts[-1])
            for pid in pids:
                print(f"[INFO] Killing stale server process with PID {pid} listening on port {port}...")
                subprocess.run(f"taskkill /F /PID {pid}", shell=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                time.sleep(0.5)
        except Exception as e:
            # Command returns non-zero exit code if no matching string is found
            pass


def delete_root_db():
    """Delete root scentice.db and backend/scentice_test.db if they exist to avoid reading stale database files."""
    root_dir = Path(__file__).resolve().parent.parent
    for db_file in [root_dir / "scentice.db", root_dir / "backend" / "scentice_test.db"]:
        if db_file.exists():
            try:
                db_file.unlink()
                print(f"[INFO] Deleted stale database file: {db_file}")
            except Exception as e:
                print(f"[WARNING] Could not delete database file {db_file}: {e}")
        else:
            print(f"[INFO] No stale database file at {db_file}. Proceeding.")


def main():
    # Ensure working directory is workspace root
    os.chdir(str(Path(__file__).resolve().parent.parent))
    
    print("=" * 60)
    print("SCENTICE UNIFIED AUTOMATED TEST RUNNER")
    print("=" * 60)
    
    # 1. Clean up root scentice.db
    delete_root_db()
    
    # 2. Kill any stale server process on port 8080 to clear rate-limiting state
    kill_process_on_port(8080)
    
    # 3. Check if the server is running on port 8080. It shouldn't be, so we start it.
    server_started_by_us = False
    server_process = None
    if not is_port_open(8080):
        print("[INFO] Starting Scentice server in the background...")
        server_process = subprocess.Popen(
            [sys.executable, "main.py"],
            cwd="backend",
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL
        )
        server_started_by_us = True
        
        # Wait up to 10 seconds for the server to be ready
        for i in range(20):
            if is_port_open(8080):
                print(f"[INFO] Server started successfully on port 8080 (took {i*0.5:.1f}s).")
                break
            time.sleep(0.5)
        else:
            print("[FATAL] Failed to start server on port 8080 within 10 seconds.")
            sys.exit(1)
    else:
        print("[INFO] Scentice server is already running on port 8080. Running tests against it.")
        
    results = {}
    
    # Run the test suites
    try:
        # A. Execute tests/integration/test_suite.py
        print("\n" + "-" * 50)
        print("1. Running Backend API Test Suite...")
        print("-" * 50)
        res_backend = subprocess.run([sys.executable, "tests/integration/test_suite.py"])
        results["backend"] = (res_backend.returncode == 0)

        # B. Execute tests/e2e/frontend_test.py
        # Running frontend tests first while the rate limiter is clean and fresh
        print("\n" + "-" * 50)
        print("2. Running Frontend UI/UX Integration Test Suite...")
        print("-" * 50)
        res_frontend = subprocess.run([sys.executable, "tests/e2e/frontend_test.py"])
        results["frontend"] = (res_frontend.returncode == 0)

        # C. Execute tests/security/security_test.py
        # Running security compliance tests last since they intentionally trigger rate limiting
        print("\n" + "-" * 50)
        print("3. Running Security Compliance Test Suite...")
        print("-" * 50)
        res_security = subprocess.run([sys.executable, "tests/security/security_test.py"])
        results["security"] = (res_security.returncode == 0)
        
    finally:
        # 4. Gracefully stop background server if we started it
        if server_started_by_us and server_process:
            print("\n" + "-" * 50)
            print("[INFO] Stopping background server started by test runner...")
            server_process.terminate()
            try:
                server_process.wait(timeout=5)
                print("[INFO] Background server stopped successfully.")
            except subprocess.TimeoutExpired:
                server_process.kill()
                print("[INFO] Background server force-killed.")
            print("-" * 50)
            
    # 5. Report pass/fail summary
    print("\n" + "=" * 60)
    print("SCENTICE TEST SUITE EXECUTION SUMMARY")
    print("=" * 60)
    for test_name, passed in results.items():
        status = "PASS" if passed else "FAIL"
        print(f"  - {test_name.capitalize().ljust(10)}: {status}")
    print("=" * 60)
    
    if all(results.values()):
        print("[SUCCESS] All test suites completed with no errors.")
        sys.exit(0)
    else:
        print("[FAILURE] One or more test suites failed.")
        sys.exit(1)


if __name__ == "__main__":
    main()
