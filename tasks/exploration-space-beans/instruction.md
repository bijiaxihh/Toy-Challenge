# Task: Space Beans · Restore the eight rings

Make each of the eight bead rings a single colour. Leave the toy at rest.

Explore the toy as needed.

Actions select visible parts using normalized image coordinates `x`, `y`.
`slide` circulates the selected bead ring by `steps` bead positions; positive
is counterclockwise when looking straight at that ring from outside the toy.
`twist` turns the selected end shell by `steps` quarter-turns about the toy's
long axis; positive follows the right-hand rule about world +X (the initial
left-to-right direction). `transfer` turns the selected central disk by `steps`
half-turns; positive is counterclockwise from its outward face. These are fixed
mechanical increments, not moves toward a colour target. Negative steps reverse
the same local motion. Any colour may occupy any ring.

`look` orbits the camera by horizontal/vertical degrees; `front` restores the
initial view. Camera movement does not change the toy. Time pauses while you
observe or think. Each reply contains 1–3 actions; reset restores the same
initial scene without replenishing the supplied reply budget.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "$schema": "https://json-schema.org/draft/2020-12/schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"enum": ["slide", "twist", "transfer"]}, "steps": {"maximum": 10, "minimum": -10, "type": "integer"}, "x": {"maximum": 1, "minimum": 0, "type": "number"}, "y": {"maximum": 1, "minimum": 0, "type": "number"}}, "required": ["action", "x", "y", "steps"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "look"}, "horizontal": {"maximum": 180, "minimum": -180, "type": "number"}, "vertical": {"maximum": 180, "minimum": -180, "type": "number"}, "zoom": {"maximum": 100, "minimum": -100, "type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "front"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}, "duration": {"maximum": 30, "minimum": 0.025, "type": "number"}}, "required": ["action"], "type": "object"}]}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
