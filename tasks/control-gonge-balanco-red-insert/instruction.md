# Task: GONGE Balanco · Complete red-insert passage

Guide the single steel ball from the outer track into the complete innermost
channel beside the central boss, and let it rest there. This outer-to-inner round
is an author-selected goal on the original red Balanco insert, not a manufacturer
challenge card. Every native track section, the transparent cover and both foot
areas are present.

You are already standing on the two foot areas. Use `load` to shift your weight:
`left` is the percentage of your load on the foot initially on the left, beside
the red connecting spine (0–100;50 is equal). `forward` is the pressure position
in millimetres along the platform toward the back of the initial view
(-65 to65;0 is the middle of each foot). These foot axes move and turn with the
platform; they are not fixed screen or world directions. `duration` is seconds
for the transition. A20kg player's total downward load is applied at those actual points;
the board's motion follows gravity and contact with the floor. These controls do
not set board angle or ball velocity. The reconstruction uses disclosed approximate
dimensions/materials and represents foot pressure, not a full human body.

`wait` holds your present stance while the board and ball continue moving.
You may lean slowly, use walls for guidance and stopping, reverse, take any
physical shortcut, and finish with the board still tilted. Rest anywhere in the
whole inner channel is accepted. Passing through it at speed, resting on a wall
or cover, or stopping in an outer channel is insufficient. No special laps or
sequence is required. The ball cannot be picked directly through the cover.

`look` changes the camera in degrees; positive `zoom` moves the view closer in
millimetres. `front` restores the initial view. `select` sets mouse-drag time only.
Mouse drag right loads the right foot; drag up shifts pressure forward. Right-drag
orbits and the wheel zooms. `reset` restarts the public
state and keeps the evaluation's existing history and remaining Step budget.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "$schema": "https://json-schema.org/draft/2020-12/schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"const": "load"}, "duration": {"exclusiveMinimum": 0, "type": "number"}, "forward": {"description": "Fore/aft foot-pressure position in mm; positive is away in the initial view.", "maximum": 65, "minimum": -65, "type": "number"}, "left": {"description": "Percentage of downward body load on the left foot. 50 is equal; below50 loads the right.", "maximum": 100, "minimum": 0, "type": "number"}}, "required": ["action", "left", "forward", "duration"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}, "duration": {"exclusiveMinimum": 0, "type": "number"}}, "required": ["action", "duration"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "look"}, "horizontal": {"type": "number"}, "vertical": {"type": "number"}, "zoom": {"type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "front"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "select"}, "duration": {"exclusiveMinimum": 0, "type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
