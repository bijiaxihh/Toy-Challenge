# Task: Latch Cube · Reconnect the six gold cords

# Reconnect the six gold cords

Turn the cube until all six faces are uniform in colour and each face’s gold cord connects across a sticker seam. Each cord runs from a hollow ring on the centre sticker to a small round bead on an edge sticker. You can hold the finished cube any way up.

Use `turn` to attempt a turn of the visible face under image coordinates `x, y`.
Coordinates are fractions of the complete image: `(0, 0)` is the top left and
`(1, 1)` is the bottom right. Choose a point inside the face you intend to turn.
`degrees` is one continuous turn of `90`, `180`, or `270` degrees in either
direction. Positive means clockwise when looking straight at the selected face;
negative means counterclockwise.

Use `look` to move your viewpoint around the cube by relative angles in degrees.
Positive `horizontal` moves around toward the right; positive `vertical` raises
the viewpoint. The vertical viewpoint stops at 82 degrees above or below level.
Use `wait` to leave the cube alone briefly.

Each submitted turn finishes before the next action begins. You can continue
turning and inspecting the cube, or use the standard `reset` action to restart.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "$schema": "https://json-schema.org/draft/2020-12/schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"const": "turn"}, "degrees": {"description": "Continuous face turn; positive clockwise as viewed from outside that face.", "enum": [-270, -180, -90, 90, 180, 270], "type": "integer"}, "x": {"description": "Horizontal image fraction, left to right.", "maximum": 1, "minimum": 0, "type": "number"}, "y": {"description": "Vertical image fraction, top to bottom.", "maximum": 1, "minimum": 0, "type": "number"}}, "required": ["action", "x", "y", "degrees"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "look"}, "horizontal": {"description": "Relative horizontal viewpoint angle in degrees.", "maximum": 360, "minimum": -360, "type": "number"}, "vertical": {"description": "Relative vertical viewpoint angle in degrees; positive raises the camera.", "maximum": 180, "minimum": -180, "type": "number"}}, "required": ["action", "horizontal", "vertical"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}}, "required": ["action"], "type": "object"}]}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
