"""Toy Challenge simulator HTTP server for Harbor task containers."""

from __future__ import annotations

import base64
from concurrent.futures import Future
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import io
import json
import os
from pathlib import Path
import queue
import shutil
import tarfile
import threading

from jsonschema import Draft202012Validator

from .protocol import (
    RESET_ACTION,
    brief_for,
    effective_schema,
    management_for,
    normalize_budgets,
    settlement_policy,
)


class SimSession:
    """Single-trial simulator state machine matching upstream `toychest.runner.run_trial`."""

    def __init__(self, tasks_root: Path, task_id: str, seed: int = 1):
        from toychest.task import load as load_task

        self.tasks_root = Path(tasks_root).resolve()
        self.task = load_task(self.tasks_root, task_id)
        self.seed = seed

        rules = self.task["run"]
        self.clock = rules["clock"]
        self.interval = rules["interval"]
        self.budgets = normalize_budgets({
            "step_budget": rules["step_budget"],
            "action_budget": rules["action_budget"],
        })
        self.attempts = rules["attempts"]
        self.shared = rules["reset_on_failure"]
        self.settlement = settlement_policy(rules)
        self.validator = Draft202012Validator(effective_schema(self.task["schema"], self.clock))
        self.brief = brief_for(self.task, self.clock, self.interval, self.budgets, self.settlement)

        self._queue: queue.Queue = queue.Queue()
        self._worker: threading.Thread | None = None
        self._host = None
        self._env_cm = None
        self._env = None

        self.attempt = 0
        self.scene_attempt = 0
        self.spent_steps = 0
        self.spent_actions = 0
        self.steps = 0
        self.actions_done = 0
        self.streak = 0
        self.obs = None
        self.done = False
        self.status = "active"
        self.termination = None
        self.detail = None
        self.settlements = []
        self.per_attempt = []

    def _pw_worker(self, started: Future) -> None:
        from toychest.browser import BrowserHost

        try:
            self._host = BrowserHost(self.tasks_root)
            self._host.__enter__()
            self._env_cm = self._host.environment(self.task["id"], clock=self.clock, interval=self.interval)
            self._env = self._env_cm.__enter__()
            self._begin_attempt()
            started.set_result(None)
        except Exception as exc:
            started.set_exception(exc)
            return

        try:
            while True:
                item = self._queue.get()
                if item is None:
                    break
                fn, fut = item
                try:
                    fut.set_result(fn())
                except Exception as exc:
                    fut.set_exception(exc)
        finally:
            try:
                if self._env_cm is not None:
                    self._env_cm.__exit__(None, None, None)
            finally:
                self._env_cm = None
                self._env = None
                if self._host is not None:
                    self._host.__exit__(None, None, None)
                    self._host = None

    def _run_on_pw(self, fn):
        fut: Future = Future()
        self._queue.put((fn, fut))
        return fut.result()

    def start(self) -> None:
        started: Future = Future()
        self._worker = threading.Thread(target=self._pw_worker, args=(started,), daemon=True)
        self._worker.start()
        started.result()

    def close(self) -> None:
        if self._worker is not None:
            self._queue.put(None)
            self._worker.join(timeout=15)
            self._worker = None

    def _left(self, limit: int | None, used_before: int, used_now: int) -> int | None:
        if limit is None:
            return None
        return limit - used_before - used_now if self.shared else limit - used_now

    def _begin_attempt(self) -> None:
        self.attempt += 1
        self.scene_attempt += 1
        self.steps = 0
        self.actions_done = 0
        self.streak = 0
        self.obs = self._env.call("reset", self.seed)
        if self.obs["phase"] != "active":
            self.status = self.obs["phase"]
            self.termination = self.obs["phase"]
            self._finalize_attempt()
            self.done = True

    def _current_context(self) -> dict:
        steps_left = self._left(self.budgets["step"], self.spent_steps, self.steps)
        actions_left = self._left(self.budgets["action"], self.spent_actions, self.actions_done)
        return {
            "attempt": self.attempt,
            "step": self.steps + 1,
            "steps_left": steps_left,
            "scene_attempt": self.scene_attempt,
            "total_step": self.spent_steps + self.steps + 1,
            "actions_left": actions_left,
            "decision": self.steps + 1,
        }

    def _public_observation(self) -> dict:
        if self.done:
            return {"done": True, "image_b64": None, "management": None}
        return {
            "done": False,
            "image_b64": base64.b64encode(self.obs["image"]).decode("ascii"),
            "management": management_for(self.brief, self._current_context()),
        }

    def _run_settlement(self, trigger: str) -> None:
        from toychest.runner import settle_environment

        if self.obs is None or self.obs["phase"] != "active":
            return
        try:
            obs, _snapshot, settled = settle_environment(self._env, self.settlement)
        except Exception as exc:
            self.detail = f"Passive settlement unavailable: {exc}"
            if self.obs["busy"]:
                self.status = "environment_error"
                self.termination = "settlement_error"
            return
        self.obs = obs
        settled.update(attempt=self.attempt, after_step=self.steps, trigger=trigger)
        self.settlements.append(settled)
        if obs["phase"] != "active":
            self.status = obs["phase"]
            self.termination = obs["phase"]
        elif settled["pending_action"]:
            self.status = "environment_error"
            self.termination = "settlement_timeout"
            self.detail = "Outcome horizon ended with an unfinished action; review the task settlement_seconds."

    def _finalize_attempt(self) -> None:
        self.per_attempt.append({
            "attempt": self.attempt,
            "steps": self.steps,
            "actions": self.actions_done,
            "phase": self.obs["phase"] if self.obs else "aborted",
            "termination": self.termination,
        })
        self.spent_steps += self.steps
        self.spent_actions += self.actions_done
        self.steps = 0
        self.actions_done = 0

    def _check_post_step(self) -> None:
        if self.obs["phase"] != "active":
            self.status = self.obs["phase"]
            self.termination = self.obs["phase"]
            self._finalize_attempt()
            if self.status == "success":
                self.done = True
                return
            step_rem = self._left(self.budgets["step"], self.spent_steps, 0)
            act_rem = self._left(self.budgets["action"], self.spent_actions, 0)
            budget_exhausted = any(v is not None and v <= 0 for v in (step_rem, act_rem))
            if not budget_exhausted and (
                (self.shared and self.obs["phase"] == "failed")
                or (not self.shared and self.attempt < self.attempts)
            ):
                self._begin_attempt()
                return
            if budget_exhausted:
                self.termination = self.termination or "budget_exhausted"
            self.done = True
            return

        trigger = None
        if self.streak >= 10:
            trigger = "format_failure"
            self.status = "failed"
            self.termination = "format_failure"
        else:
            steps_left = self._left(self.budgets["step"], self.spent_steps, self.steps)
            actions_left = self._left(self.budgets["action"], self.spent_actions, self.actions_done)
            if (steps_left is not None and steps_left <= 0) or (actions_left is not None and actions_left <= 0):
                trigger = "budget_exhausted"
                self.status = "failed"
                self.termination = "budget_exhausted"

        if trigger is not None:
            self._run_settlement(trigger)
            self._finalize_attempt()
            self.done = True

    def get_brief(self) -> dict:
        return self._run_on_pw(lambda: self.brief)

    def observe(self) -> dict:
        return self._run_on_pw(self._public_observation)

    def step(self, payload: dict) -> dict:
        return self._run_on_pw(lambda: self._step_impl(payload))

    def _step_impl(self, payload: dict) -> dict:
        if self.done:
            return self._public_observation()

        if payload.get("stop"):
            self.status = "failed"
            self.termination = "agent_stopped"
            self._run_settlement("agent_stopped")
            self._finalize_attempt()
            self.done = True
            return self._public_observation()

        actions = payload.get("actions")
        invalid = bool(payload.get("invalid")) or not isinstance(actions, list) or len(actions) == 0
        if not invalid and not all(isinstance(a, dict) for a in actions):
            invalid = True
        max_actions = 1 if self.clock == "fixed" else 3
        if not invalid and len(actions) > max_actions:
            invalid = True

        self.steps += 1
        if invalid:
            self.streak += 1
        else:
            self.streak = 0
            for index, action in enumerate(actions):
                if index and self.obs["phase"] != "active":
                    break
                remaining_actions = self._left(self.budgets["action"], self.spent_actions, self.actions_done)
                if remaining_actions is not None and remaining_actions <= 0:
                    break
                self.actions_done += 1
                if self.validator.is_valid(action):
                    result = self._env.call("act", action)
                else:
                    result = {"accepted": False, "error": "schema mismatch"}
                self.obs = self._env.call("observe")
                if action == RESET_ACTION and result["accepted"]:
                    self.scene_attempt += 1
                    break
                if not result["accepted"] and index < len(actions) - 1:
                    break

        self._check_post_step()
        return self._public_observation()

    def run_oracle(self, tar_gz_b64: str) -> dict:
        return self._run_on_pw(lambda: self._run_oracle_impl(tar_gz_b64))

    def _run_oracle_impl(self, tar_gz_b64: str) -> dict:
        task_dir = self.task["path"]
        sol_dir = task_dir / "solution"
        if sol_dir.exists():
            shutil.rmtree(sol_dir)
        sol_dir.mkdir(parents=True, exist_ok=True)

        raw = base64.b64decode(tar_gz_b64)
        with tarfile.open(fileobj=io.BytesIO(raw), mode="r:gz") as tf:
            for member in tf.getmembers():
                if member.isdir():
                    continue
                rel = Path(member.name)
                if rel.is_absolute() or ".." in rel.parts:
                    raise ValueError(f"Unsafe path in solution archive: {member.name}")
                dest = (sol_dir / rel).resolve()
                if not dest.is_relative_to(sol_dir.resolve()):
                    raise ValueError(f"Archive path escapes solution dir: {member.name}")
                dest.parent.mkdir(parents=True, exist_ok=True)
                src = tf.extractfile(member)
                if src is not None:
                    dest.write_bytes(src.read())

        self.attempt = 0
        self.scene_attempt = 0
        self.spent_steps = 0
        self.spent_actions = 0
        self.steps = 0
        self.actions_done = 0
        self.streak = 0
        self.done = False
        self.status = "active"
        self.termination = None
        self.detail = None
        self.settlements = []
        self.per_attempt = []

        self._env.call("loadSolution")
        self._begin_attempt()

        while not self.done:
            ctx = self._current_context()
            action = self._env.call(
                "oracle",
                {
                    "attempt": ctx["attempt"],
                    "step": ctx["step"],
                    "decision": ctx["decision"],
                    "clock": self.clock,
                    "interval": self.interval,
                },
            )
            if action is None:
                self.status = "failed"
                self.termination = "agent_stopped"
                self._run_settlement("agent_stopped")
                self._finalize_attempt()
                self.done = True
                break
            self.steps += 1
            self.actions_done += 1
            if self.validator.is_valid(action):
                result = self._env.call("act", action)
            else:
                result = {"accepted": False, "error": "schema mismatch"}
            self.obs = self._env.call("observe")
            if action == RESET_ACTION and result["accepted"]:
                self.scene_attempt += 1
            self._check_post_step()

        return self._result_dict()

    def verify(self) -> dict:
        return self._run_on_pw(self._verify_impl)

    def _verify_impl(self) -> dict:
        if not self.done:
            self.status = "failed"
            self.termination = "agent_stopped"
            self._run_settlement("agent_stopped")
            self._finalize_attempt()
            self.done = True
        return self._result_dict()

    def _result_dict(self) -> dict:
        success = self.status == "success"
        result = {
            "task_id": self.task["id"],
            "ability": self.task["meta"]["ability"],
            "clock": self.clock,
            "seed": self.seed,
            "status": self.status,
            "success": success,
            "reward": 1 if success else 0,
            "termination": self.termination,
            "steps": sum(a["steps"] for a in self.per_attempt),
            "actions": sum(a["actions"] for a in self.per_attempt),
            "attempts": self.per_attempt,
        }
        if self.detail:
            result["detail"] = self.detail
        if self.settlements:
            result["settlement"] = self.settlements
        return result


def make_handler(session: SimSession, oracle_token: str, verifier_token: str):
    class Handler(BaseHTTPRequestHandler):
        def _send_json(self, status_code: int, body: dict) -> None:
            data = json.dumps(body, ensure_ascii=False).encode("utf-8")
            self.send_response(status_code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def _read_json(self) -> dict:
            length = int(self.headers.get("Content-Length", "0"))
            raw = self.rfile.read(length) if length > 0 else b"{}"
            return json.loads(raw.decode("utf-8"))

        def do_GET(self) -> None:
            if self.path == "/health":
                self._send_json(200, {"ok": True, "task_id": session.task["id"]})
            elif self.path == "/brief":
                self._send_json(200, session.get_brief())
            elif self.path == "/observe":
                self._send_json(200, session.observe())
            else:
                self._send_json(404, {"error": "not found"})

        def do_POST(self) -> None:
            try:
                if self.path == "/step":
                    payload = self._read_json()
                    self._send_json(200, session.step(payload))
                elif self.path == "/oracle/run":
                    if not oracle_token or self.headers.get("X-Oracle-Token") != oracle_token:
                        self._send_json(403, {"error": "forbidden"})
                        return
                    payload = self._read_json()
                    self._send_json(200, session.run_oracle(payload["archive_b64"]))
                elif self.path == "/verify":
                    if not verifier_token or self.headers.get("X-Verifier-Token") != verifier_token:
                        self._send_json(403, {"error": "forbidden"})
                        return
                    self._send_json(200, session.verify())
                else:
                    self._send_json(404, {"error": "not found"})
            except Exception as exc:
                self._send_json(500, {"error": str(exc)})

        def log_message(self, fmt: str, *args) -> None:
            pass

    return Handler


def _ensure_synthesized_task_files(tasks_root: Path, task_id: str) -> None:
    """In clean single-container layout, `environment/env/` is copied without duplicate
    `task.toml` or `instruction.md`. Synthesize minimal in-container metadata from
    `TOY_TASK_META` so upstream `toychest.task.load()` works unchanged."""
    task_dir = tasks_root / task_id
    if (task_dir / "task.toml").is_file() and (task_dir / "instruction.md").is_file():
        return
    meta_raw = os.environ.get("TOY_TASK_META", "").strip()
    if not meta_raw:
        return
    meta = json.loads(meta_raw)
    task_dir.mkdir(parents=True, exist_ok=True)
    if not (task_dir / "task.toml").is_file():
        clocks = meta.get("clocks") or [meta["clock"]]
        clocks_toml = ", ".join(json.dumps(c) for c in clocks)
        toml_lines = [
            "[task]",
            f'id = {json.dumps(meta["id"], ensure_ascii=False)}',
            f'version = {json.dumps(str(meta.get("version", "0.1.0")), ensure_ascii=False)}',
            f'title = {json.dumps(meta.get("title", meta["id"]), ensure_ascii=False)}',
            f'ability = {json.dumps(meta["ability"], ensure_ascii=False)}',
            f'dimension = {json.dumps(meta["dimension"], ensure_ascii=False)}',
            "",
            "[run]",
            f'clock = {json.dumps(meta["clock"], ensure_ascii=False)}',
            f"clocks = [{clocks_toml}]",
            f'interval = {meta["interval"]}',
            f'step_budget = {meta["step_budget"]}',
            f'action_budget = {meta["action_budget"]}',
            f'attempts = {meta.get("attempts", 1)}',
            f'reset_on_failure = {"true" if meta.get("reset_on_failure") else "false"}',
            f'settlement_seconds = {meta["settlement_seconds"]}',
            "",
        ]
        (task_dir / "task.toml").write_text("\n".join(toml_lines), encoding="utf-8")
    if not (task_dir / "instruction.md").is_file():
        (task_dir / "instruction.md").write_text(
            "See Harbor root instruction.md.\n", encoding="utf-8"
        )


def main() -> None:
    tasks_root = Path(os.environ.get("TOY_TASKS_ROOT", "/sim_tasks"))
    task_id = os.environ["TOY_TASK_ID"]
    seed = int(os.environ.get("TOY_SEED", "1"))
    host = os.environ.get("TOY_SIM_HOST", "0.0.0.0")
    port = int(os.environ.get("TOY_SIM_PORT", "8000"))
    oracle_token = os.environ.get("TOY_ORACLE_TOKEN", "")
    verifier_token = os.environ.get("TOY_VERIFIER_TOKEN", "")

    _ensure_synthesized_task_files(tasks_root, task_id)
    session = SimSession(tasks_root=tasks_root, task_id=task_id, seed=seed)
    session.start()
    server = ThreadingHTTPServer((host, port), make_handler(session, oracle_token, verifier_token))
    try:
        server.serve_forever()
    finally:
        server.server_close()
        session.close()


if __name__ == "__main__":
    main()
