# Task: Hasbro Basket Bounce · Swisheroo

# Basket Bounce — Swisheroo

Get all three balls into the basket and keep them inside its tube while the tower is still moving. The backboard has been removed, and the round starts just after the tower has been spun and set wobbling.

- `{"action":"bounce"}` picks up the next ball and performs a standard bounce from the same release point. The pick-up, release direction and strength are identical each time; you choose when to start. The ball must bounce on the tabletop and then enter the basket.
- `{"action":"wait"}` lets the scene continue without starting a throw.

A bounce starts immediately; it does not wait for the basket. Picking up and throwing a ball takes time, and the tower keeps moving throughout the ball's flight. Balls and the tower remain physical objects after contact. A rim touch alone is not a catch: all three balls must remain inside the tube. Rebounds into the basket are legal.

Balls are used from left to right. A press while the preceding ball is still being picked up does nothing and is not queued. A missed ball can be picked up again when it is low over the tabletop and moving slowly: use `{"action":"bounce","ball":1}`, `2` or `3` in the initial left-to-right order. Omitting the number chooses the next unused ball, then a reachable missed ball. An airborne or retained ball cannot be picked up. Retrieval begins from the ball's actual position and does not restart the tower. If a ball leaves the tabletop, retry with the standard `{"action":"reset"}` control.

Each action advances 0.25 simulated seconds; observation and thinking pause the scene. Submit one action at a time. All attempts share 40 steps. Reset returns the same scene and does not replenish the budget.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "additionalProperties": false, "allOf": [{"if": {"properties": {"action": {"const": "wait"}}}, "then": {"not": {"required": ["ball"]}}}], "properties": {"action": {"description": "bounce picks up a ball and performs the same standard tabletop bounce; wait lets the scene evolve.", "enum": ["bounce", "wait"]}, "ball": {"description": "Optional ball number in the initial left-to-right order. Omit to use the next unused ball, then a reachable missed ball.", "maximum": 3, "minimum": 1, "type": "integer"}}, "required": ["action"], "type": "object"}, {"not": {"anyOf": [{"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}, {"required": ["noop"], "type": "object"}]}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "description": "Keep the current controls and advance exactly one fixed observation interval.", "properties": {"noop": {"const": true}}, "required": ["noop"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: fixed, interval 0.25 s.
Reply with exactly one action per observation. Simulation time is paused while you think and while requests are in transit or retried. After your action is submitted, the scene advances 0.25 simulated seconds before the next observation, even if the action is still busy or is rejected by the toy. Use {"noop":true} to keep the current controls and advance the same interval. Reset returns to the initial scene at time zero. Unparseable replies and actions that fail the schema do not reach the toy and do not advance time; they still cost budget.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
