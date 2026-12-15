# Task: Crossing Express · The middle crossing

Drive the blue locomotive and both wagons past the checkered finish beyond all three roads. Any contact with a road vehicle ends the attempt.

Use `accelerate` to build speed, `brake` to slow to a stop, or `coast` to hold the current speed. `wait` keeps the current motor setting. The train cannot reverse. Road traffic keeps moving while you brake or stop.

Submit one action at a time, for example `{"action":"brake"}`. Each advances the scene by 0.25 seconds; thinking pauses it. You have 40 steps total. A collision restarts the same scene if steps remain; you can also use `{"action":"reset"}` to retry. A retry does not refill the budget.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "additionalProperties": false, "properties": {"action": {"description": "Set the persistent motor mode, or wait without changing it.", "enum": ["accelerate", "brake", "coast", "wait"]}}, "required": ["action"], "type": "object"}, {"not": {"anyOf": [{"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}, {"required": ["noop"], "type": "object"}]}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "description": "Keep the current controls and advance exactly one fixed observation interval.", "properties": {"noop": {"const": true}}, "required": ["noop"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: fixed, interval 0.25 s.
Reply with exactly one action per observation. Simulation time is paused while you think and while requests are in transit or retried. After your action is submitted, the scene advances 0.25 simulated seconds before the next observation, even if the action is still busy or is rejected by the toy. Use {"noop":true} to keep the current controls and advance the same interval. Reset returns to the initial scene at time zero. Unparseable replies and actions that fail the schema do not reach the toy and do not advance time; they still cost budget.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
