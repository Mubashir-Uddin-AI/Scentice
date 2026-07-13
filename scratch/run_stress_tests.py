"""
Helper script to start Scentice server, run the stress test suite, and tear down the server.
"""

import sys
import time
import subprocess
import socket
from pathlib import Path

def is_port_open(port):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(1.0)
        return s.connect_ex(('127.0.0.1', port)) == 0

def main():
    root_dir = Path(__file__).resolve().parent.parent
    
    server_process = None
    server_started_by_us = False
    
    if not is_port_open(8080):
        print("[INFO] Starting Scentice server in the background for stress testing...")
        server_process = subprocess.Popen(
            [sys.executable, "main.py"],
            cwd=str(root_dir / "backend"),
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL
        )
        server_started_by_us = True
        
        # Wait up to 10 seconds for the server to be ready
        for i in range(20):
            if is_port_open(8080):
                print(f"[INFO] Server started successfully on port 8080.")
                break
            time.sleep(0.5)
        else:
            print("[FATAL] Failed to start server on port 8080.")
            sys.exit(1)
    else:
        print("[INFO] Server is already running on port 8080. Running tests against it.")
        
    try:
        print("[INFO] Executing stress tests...")
        result = subprocess.run(
            [sys.executable, "-m", "unittest", "scratch/stress_tests.py"],
            cwd=str(root_dir)
        )
        sys.exit(result.returncode)
    finally:
        if server_started_by_us and server_process:
            print("[INFO] Stopping background server...")
            server_process.terminate()
            try:
                server_process.wait(timeout=5)
                print("[INFO] Background server stopped successfully.")
            except subprocess.TimeoutExpired:
                server_process.kill()
                print("[INFO] Background server force-killed.")

if __name__ == "__main__":
    main()
