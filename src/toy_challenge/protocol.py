"""Exact Toy Challenge interaction protocol, prompts, schemas, and budgets.

Mirrors upstream `toychest/agent.py`, `toychest/runner.py`, and `toychest/task.py`
verbatim so the Harbor adapter and `ToyChallengeAgent` preserve 100% behavioral
parity with the original benchmark without requiring `toychest` on PYTHONPATH.
"""

from __future__ import annotations

from copy import deepcopy
import json
import math

MAX_ACTIONS = 3
OBSERVATION_PROTOCOL = "image-management-v1"

RESET_ACTION = {"action": "reset"}
RESET_SCHEMA = {
    "type": "object",
    "properties": {"action": {"const": "reset"}},
    "required": ["action"],
    "additionalProperties": False,
    "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.",
}
NOOP_SCHEMA = {
    "type": "object",
    "properties": {"noop": {"const": True}},
    "required": ["noop"],
    "additionalProperties": False,
    "description": "Keep the current controls and advance exactly one fixed observation interval.",
}


def settlement_policy(run: dict) -> dict:
    seconds = run.get("settlement_seconds", 30.0)
    if (
        type(seconds) not in {int, float}
        or not math.isfinite(seconds)
        or seconds <= 0
        or abs(seconds / 0.25 - round(seconds / 0.25)) > 1e-8
    ):
        raise ValueError("settlement_seconds must be a positive multiple of 0.25 seconds")
    return {"protocol": "passive-settlement-v1", "interval": 0.25, "max_seconds": seconds}


def normalize_budgets(values: dict) -> dict:
    budgets = {}
    for name in ("step", "action"):
        value = values.get(f"{name}_budget", -1)
        if value == -1 or value is None:
            budgets[name] = None
        elif type(value) is int and value >= 1:
            budgets[name] = value
        else:
            raise ValueError(f"{name}_budget must be a positive integer or -1 (unlimited)")
    if budgets["step"] is None and budgets["action"] is None:
        raise ValueError("Set step_budget or action_budget (at least one must be a positive integer)")
    return budgets


def effective_schema(task_schema: dict, clock: str = "action") -> dict:
    package = deepcopy(task_schema)
    if isinstance(package, dict):
        package.setdefault("$id", "urn:toychest:package-action-schema")
    reserved: dict = {
        "type": "object",
        "properties": {"action": {"const": "reset"}},
        "required": ["action"],
    }
    host_actions = [deepcopy(RESET_SCHEMA)]
    if clock == "fixed":
        reserved = {"anyOf": [reserved, {"type": "object", "required": ["noop"]}]}
        host_actions.append(deepcopy(NOOP_SCHEMA))
    return {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "anyOf": [{"allOf": [package, {"not": reserved}]}, *host_actions],
    }


def brief_for(task: dict, clock: str, interval: float, budgets: dict, settlement: dict | None = None) -> dict:
    return {
        "task_id": task["id"],
        "title": task["meta"]["title"],
        "instruction": task["instruction"],
        "action_schema": effective_schema(task["schema"], clock),
        "clock": clock,
        "interval": interval,
        "step_budget": budgets["step"],
        "action_budget": budgets["action"],
        "attempts": task["run"]["attempts"],
        "reset_on_failure": task["run"]["reset_on_failure"],
        "settlement": settlement,
    }


def management_for(brief: dict, context: dict) -> dict:
    """The exact four fields accompanying a model observation."""
    limit = brief["step_budget"]
    future_attempts = 0 if brief["reset_on_failure"] else max(0, brief["attempts"] - context["attempt"])
    total_limit = limit if brief["reset_on_failure"] or limit is None else limit * brief["attempts"]
    return {
        "attempt": context.get("scene_attempt", context["attempt"]),
        "step": context.get("total_step", context["step"]),
        "step_budget": total_limit,
        "steps_remaining": None if limit is None else context["steps_left"] + future_attempts * limit,
    }


def parse_actions(text: str | None, max_actions: int = MAX_ACTIONS):
    """Return (actions, note, error) from one JSON object in the reply."""
    if not isinstance(text, str):
        return None, None, "no usable action"
    try:
        start = text.index("{")
        value, _ = json.JSONDecoder().raw_decode(text[start:])
        if not isinstance(value, dict):
            raise ValueError("reply must be a JSON object")
        if "actions" in value:
            actions = value["actions"]
        elif isinstance(value.get("action"), str):
            actions = [{k: v for k, v in value.items() if k not in {"note", "memory"}}]
        else:
            actions = [value["action"]]
        if not isinstance(actions, list) or not all(isinstance(a, dict) for a in actions):
            raise ValueError("actions must be a list of objects")
        note = value.get("note", value.get("memory"))
        note = note if isinstance(note, str) else None
    except (ValueError, KeyError, TypeError, AttributeError):
        return None, None, "no usable action"
    if not 1 <= len(actions) <= max_actions:
        return None, note, f"reply must contain 1-{max_actions} actions, got {len(actions)}"
    return actions, note, None


def budget_text(brief: dict) -> str:
    parts = [
        f"{brief[key]} {name}"
        for key, name in (("step_budget", "steps (replies)"), ("action_budget", "actions"))
        if brief.get(key) is not None
    ]
    text = (
        " and ".join(parts) + " at most; the trial stops at whichever limit is reached first"
        if len(parts) == 2
        else parts[0] + " at most"
    )
    if brief["reset_on_failure"]:
        return text + ", shared across resets after a failure."
    if brief["attempts"] > 1:
        text += f", up to {brief['attempts']} automatically started attempts with separate budgets"
    return text + ". Manual resets never replenish the budget."


def system_prompt(max_actions: int) -> str:
    """Task-independent protocol, identical for every task and every trial."""
    return (
        "You are operating a physical toy in a simulator through a fixed action interface. "
        "The task definition, action format and budget are supplied once in this setup. "
        "Each user turn contains one scene image and a JSON object with exactly four "
        "interaction-management fields: attempt, step, step_budget, steps_remaining. "
        "Step is the cumulative reply number, starting at 1; steps_remaining includes "
        "the current reply. Attempt counts scene starts, including manual resets. "
        "A null step limit or remainder means no step limit (an action limit may still apply).\n\n"
        "Reply with exactly one JSON object:\n"
        '{"actions": [action, ...], "note": "optional short note to yourself"}\n'
        f"with 1 to {max_actions} actions. Each action must match the task's action schema.\n\n"
        "One step is one observation and your reply to it. The actions in a reply run in order "
        "without a new image in between. A step budget counts replies; an action budget counts "
        "executed actions. If an action is rejected, reset is accepted, the task ends or the action budget runs out, "
        "the remaining actions are skipped and not counted. After the last executed action you "
        "receive the new image and the four management fields. No other textual information "
        "accompanies observations: no toy state, action results, timestamps, event counts, "
        "progress, scores or reset explanations. An unparseable reply "
        "still costs one step and executes no action. "
        'The host action {"action":"reset"} restarts the same seeded scene, including held objects. '
        "It costs one action and the current reply still costs one step; it never replenishes budgets "
        "or clears conversation history. It is available in active or failed scenes, but not after success. "
        "It ends the current batch so you see the new initial scene before acting again. "
        "Automatic resets after failure, when enabled, retain their existing zero-action accounting."
    )


def task_prompt(brief: dict) -> str:
    """The task as handed to the model: instruction.md, its action schema, clock and budget."""
    text = (
        f"# Task: {brief['title']}\n\n{brief['instruction'].strip()}\n\n"
        "## Action schema (one action)\n"
        + json.dumps(brief["action_schema"], ensure_ascii=False, sort_keys=True)
        + "\n\n## Budget\n"
        + budget_text(brief)
        + f"\nClock: {brief['clock']}"
        + ("" if brief["clock"] == "action" else f", interval {brief['interval']} s")
        + "."
    )
    if brief["clock"] == "fixed":
        text += (
            "\nReply with exactly one action per observation. Simulation time is paused while "
            "you think and while requests are in transit or retried. After your action is submitted, "
            f"the scene advances {brief['interval']} simulated seconds before the next observation, "
            "even if the action is still busy or is rejected by the toy. "
            'Use {"noop":true} to keep the current controls and advance the same interval. '
            "Reset returns to the initial scene at time zero. Unparseable replies and actions "
            "that fail the schema do not reach the toy and do not advance time; they still cost budget."
        )
    if brief.get("settlement"):
        text += (
            "\nWhen the decision/action budget is exhausted, no further commands or model replies "
            "are allowed. Existing controls and grips remain unchanged while the host advances "
            f"the scene in 0.25-second intervals for up to {brief['settlement']['max_seconds']:g} "
            "additional simulated seconds, stopping at task success or failure. This passive "
            "outcome settlement does not consume steps or actions and never releases, stops, "
            "retrieves, or resets anything for you."
        )
    return text
