# Task: Hungry Hungry Hippos · Race for the last marble

There is one white marble left. Collect it with the green hippo before the pink player does.

The pink player operates its own tail. Both hippos extend, close and return through the same physical mechanism. A marble counts only after it enters a collection well. Other hippos are at rest.

Control the green tail with `lever` and a `position` from 0 (released) to 1 (fully pressed). Intermediate positions, holding and repeated pressing are allowed. The position stays as requested until changed. Releasing removes hand force and lets the spring return the neck. Marble-release levers remain usable; their cups are now empty.

Each action or wait advances 0.25 seconds. Thinking does not advance the toy. You have 40 shared steps including resets. This local control interface uses the toy's levers; an escaped marble remains on the surrounding table and can be recorded, while resetting restarts the round within the same shared budget.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"const": "lever"}, "position": {"maximum": 1, "minimum": 0, "type": "number"}}, "required": ["action", "position"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "feed"}, "feeder": {"maximum": 2, "minimum": 0, "type": "integer"}, "position": {"maximum": 1, "minimum": 0, "type": "number"}}, "required": ["action", "feeder", "position"], "type": "object"}]}, {"not": {"anyOf": [{"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}, {"required": ["noop"], "type": "object"}]}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "description": "Keep the current controls and advance exactly one fixed observation interval.", "properties": {"noop": {"const": true}}, "required": ["noop"], "type": "object"}]}

## Budget
40 steps (replies) at most. Manual resets never replenish the budget.
Clock: fixed, interval 0.25 s.
Reply with exactly one action per observation. Simulation time is paused while you think and while requests are in transit or retried. After your action is submitted, the scene advances 0.25 simulated seconds before the next observation, even if the action is still busy or is rejected by the toy. Use {"noop":true} to keep the current controls and advance the same interval. Reset returns to the initial scene at time zero. Unparseable replies and actions that fail the schema do not reach the toy and do not advance time; they still cost budget.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
