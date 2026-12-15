"""Harbor external agent (`BaseAgent`) for Toy Challenge (Scenario 3 parity agent).

Preserves Toy Challenge's exact visual-only, atomic-action interaction protocol:
- No bash tool, no file access, no code execution, no function-calling tools.
- Every user turn contains ONLY:
    1) One PNG scene image
    2) The exact four management fields: {attempt, step, step_budget, steps_remaining}
- Every assistant turn is parsed as pure JSON: {"actions": [...], "note": "..."}.
- Writes Harbor-standard ATIF-v1.8 `trajectory.json` and supports Harbor's
  `MODEL_CONNECTION` / `--base-url` auth resolution as well as `configs/models.yaml`.
"""

from __future__ import annotations

import asyncio
import base64
from datetime import datetime, timezone
import json
import os
from pathlib import Path
from typing import Any
from uuid import uuid4

from .models import PROTOCOLS, create_model
from .protocol import MAX_ACTIONS, OBSERVATION_PROTOCOL, parse_actions, system_prompt, task_prompt
from .types import ModelError

try:
    from harbor.agents.agent_auth_resolution import ModelConnectionSpec, ProviderAccess
    from harbor.agents.base import BaseAgent
    from harbor.agents.capabilities import AgentCapabilities
    from harbor.environments.base import BaseEnvironment
    from harbor.models.agent.context import AgentContext
    from harbor.models.model_api_format import ModelApiFormat

    _HARBOR_AVAILABLE = True
except ImportError:
    _HARBOR_AVAILABLE = False

    class BaseAgent:  # type: ignore[no-redef]
        def __init__(self, logs_dir: Path, model_name: str | None = None, **kwargs: Any):
            self.logs_dir = Path(logs_dir)
            self.model_name = model_name
            self.kwargs = kwargs

    BaseEnvironment = Any  # type: ignore[misc,assignment]
    AgentContext = Any  # type: ignore[misc,assignment]


DEFAULT_BASE_URLS = {
    "responses": "https://api.openai.com/v1",
    "chat": "https://api.openai.com/v1",
    "messages": "https://api.anthropic.com/v1",
    "gemini": "https://generativelanguage.googleapis.com/v1beta",
}

DEFAULT_KEY_ENVS = {
    "responses": ("OPENAI_API_KEY",),
    "chat": ("OPENAI_API_KEY", "DEEPSEEK_API_KEY", "MOONSHOT_API_KEY", "OPENROUTER_API_KEY"),
    "messages": ("ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_API_KEY"),
    "gemini": ("GEMINI_API_KEY", "GOOGLE_API_KEY"),
}


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def _infer_protocol(model_name: str, provider: str | None = None) -> str:
    hint = f"{provider or ''}/{model_name}".lower()
    if any(k in hint for k in ("anthropic", "claude", "opus", "sonnet", "haiku")):
        return "messages"
    if any(k in hint for k in ("gemini", "google")):
        return "gemini"
    if any(k in hint for k in ("openai-responses", "openai/", "gpt-")):
        return "responses"
    return "chat"


def _map_harbor_api_format(api_format: Any) -> str | None:
    if api_format is None:
        return None
    val = str(getattr(api_format, "value", api_format)).lower()
    if "responses" in val:
        return "responses"
    if "anthropic" in val or "messages" in val:
        return "messages"
    if "gemini" in val or "google" in val:
        return "gemini"
    if "chat" in val or "openai" in val:
        return "chat"
    return None


STANDARD_PROVIDERS = {"openai", "anthropic", "google", "gemini", "openai-responses"}


def _strip_provider(model_name: str) -> str:
    if "/" in model_name:
        prefix, rest = model_name.split("/", 1)
        if prefix.lower() in STANDARD_PROVIDERS:
            return rest
    return model_name


def _resolve_api_key(protocol: str, explicit_env: str | None = None) -> str:
    candidates = [explicit_env] if explicit_env else list(DEFAULT_KEY_ENVS.get(protocol, ("OPENAI_API_KEY",)))
    for env_name in candidates:
        if env_name and os.environ.get(env_name):
            return os.environ[env_name]
    raise ValueError(f"Missing API key for protocol {protocol!r}; checked {candidates}")


def _build_extra(protocol: str, effort: str | None) -> dict | None:
    if not effort:
        return None
    if protocol == "responses":
        return {"reasoning": {"effort": effort}}
    if protocol == "messages":
        return {"output_config": {"effort": effort}}
    if protocol == "chat":
        return {"reasoning_effort": effort}
    return None


class ToyChallengeAgent(BaseAgent):
    """External Harbor agent enforcing Toy Challenge's pure visual + atomic JSON loop."""

    if _HARBOR_AVAILABLE:
        capabilities = AgentCapabilities(atif=True, base_url=True)
        MODEL_CONNECTION = ModelConnectionSpec(
            default_provider="openai",
            agent_provider_access=ProviderAccess(
                api_key_candidate_names=[
                    "OPENAI_API_KEY",
                    "ANTHROPIC_AUTH_TOKEN",
                    "ANTHROPIC_API_KEY",
                    "GEMINI_API_KEY",
                    "GOOGLE_API_KEY",
                ],
                base_url_candidate_names=[
                    "TOY_CHALLENGE_BASE_URL",
                    "OPENAI_BASE_URL",
                    "ANTHROPIC_BASE_URL",
                ],
            ),
            supported_api_formats=[
                ModelApiFormat.OPENAI_RESPONSES,
                ModelApiFormat.OPENAI_CHAT_COMPLETIONS,
                ModelApiFormat.ANTHROPIC_MESSAGES,
            ],
            default_api_format_by_provider={
                "openai": ModelApiFormat.OPENAI_RESPONSES,
                "anthropic": ModelApiFormat.ANTHROPIC_MESSAGES,
                "default": ModelApiFormat.OPENAI_CHAT_COMPLETIONS,
            },
        )

    @staticmethod
    def name() -> str:
        return "toy-challenge-agent"

    def version(self) -> str | None:
        return "1.0.0"

    def __init__(
        self,
        logs_dir: Path,
        model_name: str | None = None,
        *,
        profile: str | None = None,
        models_config: str | None = None,
        api_model: str | None = None,
        protocol: str | None = None,
        base_url: str | None = None,
        api_key_env: str | None = None,
        effort: str | None = None,
        max_tokens: int = 65536,
        max_actions: int = MAX_ACTIONS,
        retries: int = 3,
        backoff: float = 2.0,
        timeout: int = 600,
        **kwargs: Any,
    ):
        super().__init__(logs_dir=logs_dir, model_name=model_name, **kwargs)
        self.profile = profile
        self.models_config = models_config
        self.api_model = api_model
        self.protocol = protocol
        self.base_url = base_url
        self.api_key_env = api_key_env
        self.effort = effort
        self.max_tokens = int(max_tokens)
        self.max_actions = int(max_actions)
        self.retries = int(retries)
        self.backoff = float(backoff)
        self.timeout = int(timeout)
        self._model = None

    def _build_model(self):
        if self.profile:
            cfg = Path(self.models_config) if self.models_config else Path("configs/models.yaml")
            return create_model(self.profile, cfg)

        conn = getattr(self, "model_connection", None)
        if conn is not None and getattr(conn, "api_key", None):
            proto = (
                self.protocol
                or _map_harbor_api_format(getattr(conn, "api_format", None))
                or _infer_protocol(getattr(conn, "model_id", None) or (self.model_name or ""), getattr(conn, "provider", None))
            )
            if proto not in PROTOCOLS:
                raise ValueError(f"Unsupported protocol {proto!r}; expected one of {sorted(PROTOCOLS)}")
            model_id = self.api_model or getattr(conn, "model_id", None) or _strip_provider(self.model_name or "")
            base_url = self.base_url or getattr(conn, "execution_base_url", None) or DEFAULT_BASE_URLS[proto]
            return PROTOCOLS[proto](
                model=model_id,
                base_url=base_url,
                api_key=conn.api_key,
                timeout=self.timeout,
                extra=_build_extra(proto, self.effort),
                name=self.model_name or model_id,
            )

        if not self.model_name and not self.api_model:
            raise ValueError("Provide either -m <model_name> or --ak profile=<profile_name>")

        proto = self.protocol or _infer_protocol(self.model_name or self.api_model or "")
        if proto not in PROTOCOLS:
            raise ValueError(f"Unsupported protocol {proto!r}; expected one of {sorted(PROTOCOLS)}")

        model_id = self.api_model or _strip_provider(self.model_name or "")
        base_url = self.base_url or DEFAULT_BASE_URLS[proto]
        api_key = _resolve_api_key(proto, self.api_key_env)

        return PROTOCOLS[proto](
            model=model_id,
            base_url=base_url,
            api_key=api_key,
            timeout=self.timeout,
            extra=_build_extra(proto, self.effort),
            name=self.model_name or model_id,
        )

    async def setup(self, environment: BaseEnvironment) -> None:
        self._model = self._build_model()
        res = await environment.exec("python3 /usr/local/bin/toy_client.py health")
        if res.return_code != 0:
            raise RuntimeError(f"Toy Challenge simulator server unhealthy: {res.stderr or res.stdout}")

    async def _exec_json(self, environment: BaseEnvironment, command: str) -> dict:
        res = await environment.exec(command)
        if res.return_code != 0:
            raise RuntimeError(f"Simulator client failed ({res.return_code}): {res.stderr or res.stdout}")
        return json.loads(res.stdout)

    async def _complete_with_retries(self, messages: list[dict]):
        for attempt in range(self.retries + 1):
            try:
                return await asyncio.to_thread(self._model.complete, messages, self.max_tokens)
            except ModelError as failure:
                if not failure.retryable or failure.fatal or attempt == self.retries:
                    raise
                await asyncio.sleep(self.backoff * (2 ** attempt))

    def _write_atif_trajectory(
        self,
        *,
        session_id: str,
        model_label: str,
        brief: dict,
        atif_steps: list[dict],
        total_in: int,
        total_out: int,
        turns: int,
    ) -> None:
        payload = {
            "schema_version": "ATIF-v1.8",
            "session_id": session_id,
            "agent": {
                "name": self.name(),
                "version": self.version() or "1.0.0",
                "model_name": model_label,
            },
            "steps": atif_steps,
            "final_metrics": {
                "total_prompt_tokens": total_in,
                "total_completion_tokens": total_out,
                "total_steps": len(atif_steps),
            },
            "extra": {
                "task_id": brief["task_id"],
                "clock": brief["clock"],
                "step_budget": brief["step_budget"],
                "turns": turns,
                "observation_protocol": OBSERVATION_PROTOCOL,
            },
        }
        (self.logs_dir / "trajectory.json").write_text(
            json.dumps(payload, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    async def run(
        self,
        instruction: str,
        environment: BaseEnvironment,
        context: AgentContext,
    ) -> None:
        if self._model is None:
            self._model = self._build_model()

        self.logs_dir.mkdir(parents=True, exist_ok=True)
        frames_dir = self.logs_dir / "frames"
        frames_dir.mkdir(parents=True, exist_ok=True)
        traj_path = self.logs_dir / "trajectory.jsonl"

        brief = await self._exec_json(environment, "python3 /usr/local/bin/toy_client.py brief")
        reply_limit = 1 if brief["clock"] == "fixed" else self.max_actions

        sys_text = system_prompt(reply_limit)
        task_text = instruction.strip() if (instruction and instruction.strip()) else task_prompt(brief)
        full_setup = f"{sys_text}\n\n{task_text}"
        (self.logs_dir / "prompt.txt").write_text(full_setup + "\n", encoding="utf-8")

        messages: list[dict] = [
            {
                "role": "system",
                "parts": [
                    {"kind": "text", "text": sys_text},
                    {"kind": "text", "text": task_text},
                ],
            }
        ]

        session_id = uuid4().hex
        model_label = self.model_name or getattr(self._model, "model", None) or getattr(self._model, "name", "unknown")
        atif_steps: list[dict] = [
            {
                "step_id": 1,
                "timestamp": _utc_now_iso(),
                "source": "system",
                "message": full_setup,
            }
        ]

        obs = await self._exec_json(environment, "python3 /usr/local/bin/toy_client.py observe")
        total_in = 0
        total_out = 0
        turn = 0

        try:
            with traj_path.open("w", encoding="utf-8") as traj_file:
                while not obs.get("done"):
                    turn += 1
                    image_bytes = base64.b64decode(obs["image_b64"])
                    management = obs["management"]
                    mgmt_text = json.dumps(management)

                    frame_rel = f"frames/turn-{turn:03d}.png"
                    (self.logs_dir / frame_rel).write_bytes(image_bytes)

                    atif_steps.append(
                        {
                            "step_id": len(atif_steps) + 1,
                            "timestamp": _utc_now_iso(),
                            "source": "user",
                            "message": [
                                {
                                    "type": "image",
                                    "source": {"media_type": "image/png", "path": frame_rel},
                                },
                                {"type": "text", "text": mgmt_text},
                            ],
                        }
                    )

                    user_msg = {
                        "role": "user",
                        "parts": [
                            {"kind": "image", "image": image_bytes},
                            {"kind": "text", "text": mgmt_text},
                        ],
                    }
                    req_messages = messages + [user_msg]
                    reply = await self._complete_with_retries(req_messages)

                    assistant_msg: dict[str, Any] = {
                        "role": "assistant",
                        "parts": [{"kind": "text", "text": reply.text}],
                    }
                    if reply.raw is not None:
                        assistant_msg["raw"] = reply.raw
                    messages = req_messages + [assistant_msg]

                    usage = reply.usage or {}
                    in_tok = int(usage.get("input_tokens") or usage.get("prompt_tokens") or 0)
                    out_tok = int(usage.get("output_tokens") or usage.get("completion_tokens") or 0)
                    total_in += in_tok
                    total_out += out_tok

                    actions, note, error = parse_actions(reply.text, reply_limit)
                    agent_step: dict[str, Any] = {
                        "step_id": len(atif_steps) + 1,
                        "timestamp": _utc_now_iso(),
                        "source": "agent",
                        "model_name": model_label,
                        "message": reply.text,
                        "extra": {
                            "parsed_actions": actions,
                            "note": note,
                            "parse_error": error,
                            "latency": reply.latency,
                        },
                    }
                    if in_tok or out_tok:
                        agent_step["metrics"] = {
                            "prompt_tokens": in_tok,
                            "completion_tokens": out_tok,
                        }
                    atif_steps.append(agent_step)

                    step_payload = {
                        "actions": actions,
                        "invalid": bool(error) or not actions,
                        "error": error,
                        "note": note,
                    }
                    payload_b64 = base64.b64encode(
                        json.dumps(step_payload, ensure_ascii=False).encode("utf-8")
                    ).decode("ascii")

                    traj_file.write(
                        json.dumps(
                            {
                                "turn": turn,
                                "management": management,
                                "frame": frame_rel,
                                "reply_text": reply.text,
                                "parsed_actions": actions,
                                "note": note,
                                "parse_error": error,
                                "usage": usage,
                                "latency": reply.latency,
                            },
                            ensure_ascii=False,
                        )
                        + "\n"
                    )
                    traj_file.flush()

                    obs = await self._exec_json(
                        environment,
                        f"python3 /usr/local/bin/toy_client.py step --b64 {payload_b64}",
                    )
        finally:
            self._write_atif_trajectory(
                session_id=session_id,
                model_label=model_label,
                brief=brief,
                atif_steps=atif_steps,
                total_in=total_in,
                total_out=total_out,
                turns=turn,
            )

        if context is not None:
            if hasattr(context, "n_input_tokens"):
                context.n_input_tokens = total_in
            if hasattr(context, "n_output_tokens"):
                context.n_output_tokens = total_out
            if hasattr(context, "metadata") and isinstance(context.metadata, dict):
                context.metadata.update({"turns": turn, "task_id": brief["task_id"], "clock": brief["clock"]})
