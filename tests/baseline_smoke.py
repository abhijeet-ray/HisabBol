"""Run the HTTP, race and conversation checks against a private fictional ledger."""
import argparse
from concurrent.futures import ThreadPoolExecutor
import os
from pathlib import Path
import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Barrier, Thread
import time
from secrets import token_urlsafe
from uuid import uuid4

import httpx
import uvicorn


ROOT = Path(__file__).resolve().parents[1]


def check_races(client):
    def create(path, **body):
        return client.post(path, json=body).raise_for_status().json()["id"]

    customer = create("/api/customers", name="Fiction Audit")

    def draft(kind, amount):
        return client.post("/api/drafts", json={"customer_id": customer, "kind": kind,
                                                 "amount": amount, "operation_id": uuid4().hex}).raise_for_status().json()

    def confirm_together(ids):
        gate = Barrier(len(ids))

        def confirm(draft):
            gate.wait(timeout=10)
            return client.post(f"/api/drafts/{draft['id']}/confirm", json={"confirm": True, "reviewed_kind": draft["kind"], "review_revision": draft["review_revision"]}).status_code

        with ThreadPoolExecutor(max_workers=len(ids)) as pool:
            return sorted(pool.map(confirm, ids))

    def ledger_state():
        snapshot = client.get("/api/dashboard").raise_for_status().json()
        balance = next(p["balance"] for p in snapshot["customers"] if p["id"] == customer)
        return balance, sum(e["customer_id"] == customer for e in snapshot["history"])

    assert confirm_together([draft("credit", 10000)] * 4) == [200] * 4
    assert ledger_state() == (10000, 1)
    print("PASS four confirmations, one 10000-paise entry")
    assert confirm_together([draft("repayment", 8000), draft("repayment", 8000)]) == [200, 409]
    assert ledger_state() == (2000, 2)
    print("PASS competing repayments, 2000 paise remaining")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--chrome", type=Path, help="also run the two headless viewport checks")
    args = parser.parse_args()
    with TemporaryDirectory() as folder, socket.socket() as listener:
        os.environ["HISABBOL_DB_PATH"] = str(Path(folder) / "fiction.db")
        os.environ["HISABBOL_DEMO_MODE"] = "local"
        os.environ["HISABBOL_ADMIN_TOKEN"] = token_urlsafe(32)
        sys.path.insert(0, str(ROOT))
        import app  # Bind both engines to the disposable directory before startup.

        listener.bind(("127.0.0.1", 0))
        url = f"http://127.0.0.1:{listener.getsockname()[1]}"
        server = uvicorn.Server(uvicorn.Config(app.app, log_level="warning"))
        thread = Thread(target=server.run, kwargs={"sockets": [listener]})
        thread.start()
        try:
            deadline = time.monotonic() + 15
            while not server.started:
                if not thread.is_alive() or time.monotonic() >= deadline:
                    raise RuntimeError("Local server did not start")
                time.sleep(0.05)
            with httpx.Client(base_url=url, trust_env=False, timeout=20) as client:
                assert client.get("/api/health").raise_for_status().json() == {"status": "ok"}
                print("PASS local API health")
                check_races(client)
            if args.chrome:
                subprocess.run(["node", "tests/check_viewports.js", str(args.chrome), url,
                                folder], cwd=ROOT, check=True, timeout=60)
            subprocess.run(["node", "tests/test_voice_flow.js"], cwd=ROOT, check=True,
                           env={**os.environ, "HB_TEST_URL": url}, timeout=180)
        finally:
            server.should_exit = True
            thread.join()
            app.demo_engine.dispose()
            app.main_engine.dispose()


if __name__ == "__main__":
    main()
