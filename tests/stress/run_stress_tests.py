"""
Helper script to start Scentice server, run the stress test suite, and tear down the server.
"""

import os
import sys
import time
import subprocess
import socket
from pathlib import Path

def is_port_open(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(1.0)
        return s.connect_ex(('127.0.0.1', port)) == 0

def _build_test_server_env(backend_dir):
    env = os.environ.copy()
    env["NO_PROXY"] = "127.0.0.1,localhost"
    env["no_proxy"] = "127.0.0.1,localhost"
    env.setdefault("ENCRYPTION_KEY", "fS4J9_0hYV-8fS-1G_S4J9_0hYV-8fS-1G_S4J9_0hY=")
    env.setdefault("ADMIN_SECRET_KEY", "test-admin-secret-key-for-scentice-stress-tests-1234567890")
    env.setdefault("ADMIN_USERNAME", "admin")
    if not env.get("ADMIN_PASSWORD_HASH"):
        if str(backend_dir) not in sys.path:
            sys.path.insert(0, str(backend_dir))
        os.environ["ENCRYPTION_KEY"] = env["ENCRYPTION_KEY"]
        from security import hash_password
        env["ADMIN_PASSWORD_HASH"] = hash_password("TestAdminPassword123!")
    return env

def start_server(backend_dir, server_env):
    server_process = subprocess.Popen(
        [sys.executable, "main.py"],
        cwd=str(backend_dir),
        env=server_env,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL
    )
    for _ in range(20):
        if is_port_open(8080):
            print("[INFO] Server started successfully on port 8080.")
            return server_process
        time.sleep(0.5)
    server_process.terminate()
    print("[FATAL] Failed to start server on port 8080.")
    sys.exit(1)


def stop_server(server_process):
    if server_process:
        print("[INFO] Stopping background server...")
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


def main():
    root_dir = Path(__file__).resolve().parent.parent.parent
    backend_dir = root_dir / "backend"
    server_env = _build_test_server_env(backend_dir)

    server_process = None
    server_started_by_us = False

    if not is_port_open(8080):
        print("[INFO] Starting Scentice server in the background for stress testing...")
        server_process = start_server(backend_dir, server_env)
        server_started_by_us = True
    else:
        print("[INFO] Server is already running on port 8080. Running tests against it.")

    try:
        print("[INFO] Executing stress tests...")
        res_stress = subprocess.run(
            [sys.executable, "-m", "unittest", "tests/stress/stress_tests.py"],
            cwd=str(root_dir)
        )
        if server_started_by_us and server_process:
            stop_server(server_process)
            server_process = start_server(backend_dir, server_env)
        res_adv = subprocess.run(
            [sys.executable, "-m", "unittest", "tests/stress/adversarial_stress_test.py"],
            cwd=str(root_dir)
        )
        sys.exit(0 if res_stress.returncode == 0 and res_adv.returncode == 0 else 1)
    finally:
        if server_started_by_us and server_process:
            stop_server(server_process)

if __name__ == "__main__":
    main()
