#!/usr/bin/env python3
"""Zero-dependency HTTP client installed in the Harbor task container (/usr/local/bin/toy_client.py).

Lazily starts and talks to the local Toy Challenge simulator server at TOY_SIM_URL
(default: http://127.0.0.1:8000). Used by:
- ToyChallengeAgent (brief / observe / step)
- solution/solve.sh (oracle)
- tests/test.sh (verify)
"""

from __future__ import annotations

import argparse
import base64
import fcntl
import io
import json
import os
from pathlib import Path
import subprocess
import sys
import tarfile
import time
import urllib.error
import urllib.parse
import urllib.request


SIM_URL = os.environ.get("TOY_SIM_URL", "http://127.0.0.1:8000").rstrip("/")
DEFAULT_ORACLE_TOKEN = "toy-challenge-oracle-secret"
DEFAULT_VERIFIER_TOKEN = "toy-challenge-verifier-secret"


def _health_ok(timeout: float = 1.5) -> bool:
    try:
        with urllib.request.urlopen(f"{SIM_URL}/health", timeout=timeout) as resp:
            return resp.status == 200
    except Exception:
        return False


def _ensure_local_sim() -> None:
    """In single-container mode (127.0.0.1/localhost), lazily start sim_server once and share it across agent/oracle/verifier."""
    parsed = urllib.parse.urlparse(SIM_URL)
    if parsed.hostname not in {"127.0.0.1", "localhost"}:
        return
    if _health_ok(timeout=1.5):
        return

    lock_path = Path("/tmp/toy-sim-server.lock")
    log_path = Path("/tmp/toy-sim-server.log")
    with lock_path.open("a+", encoding="utf-8") as lock_file:
        fcntl.flock(lock_file.fileno(), fcntl.LOCK_EX)
        if _health_ok(timeout=1.5):
            return

        task_id = os.environ.get("TOY_TASK_ID", "").strip()
        if not task_id:
            marker = Path("/opt/toy-task-id")
            if marker.is_file():
                task_id = marker.read_text(encoding="utf-8").strip()
        if not task_id:
            raise SystemExit("TOY_TASK_ID is not set; cannot auto-start local toy_challenge.sim_server")

        env = os.environ.copy()
        env["TOY_TASK_ID"] = task_id
        env.setdefault("TOY_TASKS_ROOT", "/sim_tasks")
        env.setdefault("TOY_SIM_HOST", "127.0.0.1")
        env.setdefault("TOY_SIM_PORT", str(parsed.port or 8000))
        env.setdefault("TOY_ORACLE_TOKEN", DEFAULT_ORACLE_TOKEN)
        env.setdefault("TOY_VERIFIER_TOKEN", DEFAULT_VERIFIER_TOKEN)

        with log_path.open("ab") as log_fh:
            proc = subprocess.Popen(
                [sys.executable, "-m", "toy_challenge.sim_server"],
                env=env,
                stdin=subprocess.DEVNULL,
                stdout=log_fh,
                stderr=subprocess.STDOUT,
                start_new_session=True,
                close_fds=True,
            )

        deadline = time.monotonic() + 120.0
        while time.monotonic() < deadline:
            if _health_ok(timeout=1.5):
                return
            if proc.poll() is not None:
                tail = log_path.read_text(encoding="utf-8", errors="replace")[-2000:] if log_path.exists() else ""
                raise SystemExit(f"Local sim_server exited early (rc={proc.returncode}):\n{tail}")
            time.sleep(0.5)

        tail = log_path.read_text(encoding="utf-8", errors="replace")[-2000:] if log_path.exists() else ""
        raise SystemExit(f"Timed out waiting for local sim_server at {SIM_URL}:\n{tail}")


def _request(method: str, path: str, body: dict | None = None, headers: dict | None = None, timeout: int = 300) -> dict:
    _ensure_local_sim()
    url = f"{SIM_URL}{path}"
    data = json.dumps(body, ensure_ascii=False).encode("utf-8") if body is not None else None
    req_headers = {"Accept": "application/json"}
    if data is not None:
        req_headers["Content-Type"] = "application/json"
    if headers:
        req_headers.update(headers)
    req = urllib.request.Request(url, data=data, headers=req_headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise SystemExit(f"HTTP {exc.code} from {url}: {detail}") from exc


def cmd_health(_args) -> None:
    print(json.dumps(_request("GET", "/health", timeout=10), ensure_ascii=False))


def cmd_brief(_args) -> None:
    print(json.dumps(_request("GET", "/brief", timeout=30), ensure_ascii=False))


def cmd_observe(_args) -> None:
    print(json.dumps(_request("GET", "/observe", timeout=60), ensure_ascii=False))


def cmd_step(args) -> None:
    if args.b64:
        payload = json.loads(base64.b64decode(args.b64).decode("utf-8"))
    elif args.json:
        payload = json.loads(args.json)
    else:
        payload = json.loads(sys.stdin.read())
    print(json.dumps(_request("POST", "/step", body=payload, timeout=600), ensure_ascii=False))


def cmd_oracle(args) -> None:
    token = os.environ.get("TOY_ORACLE_TOKEN", "")
    sol_dir = Path(args.solution_dir).resolve()
    buf = io.BytesIO()
    with tarfile.open(fileobj=buf, mode="w:gz") as tf:
        for path in sorted(sol_dir.rglob("*")):
            if not path.is_file():
                continue
            rel = path.relative_to(sol_dir).as_posix()
            if rel in {"solve.sh", "solve.bat"} or rel.startswith("."):
                continue
            tf.add(path, arcname=rel)
    archive_b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    res = _request(
        "POST",
        "/oracle/run",
        body={"archive_b64": archive_b64},
        headers={"X-Oracle-Token": token},
        timeout=600,
    )
    print(json.dumps(res, ensure_ascii=False, indent=2))
    if not res.get("success"):
        raise SystemExit(f"Oracle failed: status={res.get('status')} termination={res.get('termination')}")


def cmd_verify(args) -> None:
    token = os.environ.get("TOY_VERIFIER_TOKEN", "")
    res = _request(
        "POST",
        "/verify",
        body={},
        headers={"X-Verifier-Token": token},
        timeout=600,
    )
    out_dir = Path(args.output_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    reward = 1 if res.get("success") else 0
    (out_dir / "reward.txt").write_text(f"{reward}\n", encoding="utf-8")
    (out_dir / "result.json").write_text(json.dumps(res, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(res, ensure_ascii=False, indent=2))


def main(argv=None) -> None:
    parser = argparse.ArgumentParser(prog="toy_client.py")
    sub = parser.add_subparsers(dest="cmd", required=True)

    p = sub.add_parser("health")
    p.set_defaults(func=cmd_health)

    p = sub.add_parser("brief")
    p.set_defaults(func=cmd_brief)

    p = sub.add_parser("observe")
    p.set_defaults(func=cmd_observe)

    p = sub.add_parser("step")
    p.add_argument("--b64", help="Base64-encoded JSON step payload")
    p.add_argument("--json", help="Raw JSON step payload")
    p.set_defaults(func=cmd_step)

    p = sub.add_parser("oracle")
    p.add_argument("--solution-dir", default="/solution")
    p.set_defaults(func=cmd_oracle)

    p = sub.add_parser("verify")
    p.add_argument("--output-dir", default="/logs/verifier")
    p.set_defaults(func=cmd_verify)

    args = parser.parse_args(argv)
    args.func(args)


if __name__ == "__main__":
    main()
