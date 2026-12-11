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
                if len(parts) >= 5 and parts[1].endswith(f":{port}") and parts[-1] != "0":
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


def build_test_server_env(root_dir):
    """Ensure required security environment variables are present for the local test server."""
    env = os.environ.copy()
    env["NO_PROXY"] = "127.0.0.1,localhost"
    env["no_proxy"] = "127.0.0.1,localhost"
    env.setdefault("ENCRYPTION_KEY", "fS4J9_0hYV-8fS-1G_S4J9_0hYV-8fS-1G_S4J9_0hY=")
    env.setdefault("ADMIN_SECRET_KEY", "test-admin-secret-key-for-scentice-runner-1234567890")
    env.setdefault("ADMIN_USERNAME", "admin")
    if not env.get("ADMIN_PASSWORD_HASH"):
        backend_dir = str(root_dir / "backend")
        if backend_dir not in sys.path:
            sys.path.insert(0, backend_dir)
        os.environ["ENCRYPTION_KEY"] = env["ENCRYPTION_KEY"]
        from security import hash_password
        env["ADMIN_PASSWORD_HASH"] = hash_password("TestAdminPassword123!")
    return env


def start_server(root_dir, server_env):
    """Start Scentice server on port 8080 and wait until ready."""
    server_process = subprocess.Popen(
        [sys.executable, "main.py"],
        cwd=str(root_dir / "backend"),
        env=server_env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
    )
    for i in range(20):
        if is_port_open(8080):
            print(f"[INFO] Server started successfully on port 8080 (took {i*0.5:.1f}s).")
            return server_process
        time.sleep(0.5)
    server_process.terminate()
    print("[FATAL] Failed to start server on port 8080 within 10 seconds.")
    sys.exit(1)


def stop_server(server_process):
    """Gracefully stop background server started by the runner."""
    if server_process:
        print("\n" + "-" * 50)
        print("[INFO] Stopping background server started by test runner...")
        if sys.platform.startswith("win"):
            subprocess.run(
                ["taskkill", "/F", "/T", "/PID", str(server_process.pid)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            try:
                server_process.wait(timeout=5)
            except Exception:
                pass
            print("[INFO] Background server stopped successfully.")
        else:
            server_process.terminate()
            try:
                server_process.wait(timeout=5)
                print("[INFO] Background server stopped successfully.")
            except subprocess.TimeoutExpired:
                server_process.kill()
                print("[INFO] Background server force-killed.")
        print("-" * 50)


def main():
    root_dir = Path(__file__).resolve().parent.parent
    os.chdir(str(root_dir))
    server_env = build_test_server_env(root_dir)
    
    print("=" * 60)
    print("SCENTICE UNIFIED AUTOMATED TEST RUNNER")
    print("=" * 60)
    
    # 1. Clean up root scentice.db
    delete_root_db()
    
    # 2. Kill any stale server process on port 8080 to clear rate-limiting state
    kill_process_on_port(8080)
    
    # 3. Start server on port 8080
    server_started_by_us = False
    server_process = None
    if not is_port_open(8080):
        print("[INFO] Starting Scentice server in the background...")
        server_process = start_server(root_dir, server_env)
        server_started_by_us = True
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

        # B. Execute tests/e2e/cms_e2e_test.py (uses isolated port 8081 & cms_test.db)
        print("\n" + "-" * 50)
        print("2. Running CMS E2E Test Suite...")
        print("-" * 50)
        res_cms = subprocess.run([sys.executable, "tests/e2e/cms_e2e_test.py"])
        results["cms_e2e"] = (res_cms.returncode == 0)

        # C. Execute tests/e2e/frontend_test.py
        # Running frontend tests while the rate limiter is clean and fresh
        print("\n" + "-" * 50)
        print("3. Running Frontend UI/UX Integration Test Suite...")
        print("-" * 50)
        res_frontend = subprocess.run([sys.executable, "tests/e2e/frontend_test.py"])
        results["frontend"] = (res_frontend.returncode == 0)

        # D. Execute tests/security/security_test.py
        # Running security compliance tests before stress tests (triggers rate limit)
        print("\n" + "-" * 50)
        print("4. Running Security Compliance Test Suite...")
        print("-" * 50)
        res_security = subprocess.run([sys.executable, "tests/security/security_test.py"])
        results["security"] = (res_security.returncode == 0)

        # E. Restart server to reset in-memory rate limiter before stress tests
        if server_started_by_us and server_process:
            stop_server(server_process)
            server_process = start_server(root_dir, server_env)

        print("\n" + "-" * 50)
        print("5. Running Stress Test Suite...")
        print("-" * 50)
        res_stress = subprocess.run([sys.executable, "tests/stress/stress_tests.py"])

        # Restart server to reset in-memory rate limiter before adversarial tests
        if server_started_by_us and server_process:
            stop_server(server_process)
            server_process = start_server(root_dir, server_env)

        print("\n" + "-" * 50)
        print("6. Running Adversarial Stress Test Suite...")
        print("-" * 50)
        res_adv = subprocess.run([sys.executable, "tests/stress/adversarial_stress_test.py"])
        results["stress"] = (res_stress.returncode == 0 and res_adv.returncode == 0)
        
    finally:
        # 4. Gracefully stop background server if we started it
        if server_started_by_us and server_process:
            stop_server(server_process)
            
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
