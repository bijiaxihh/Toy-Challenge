# Task: Interlocking drawers · Retrieve the orange block

# Retrieve the orange block

Remove the orange block from the red front drawer and leave it resting inside the blue tray on the table. All of the block must be inside the tray, and your hand must release it.

This is an authored wooden sorting-box mechanism with two captive drawers. The red drawer slides forward/backward; the blue drawer on the right slides right/left. Their rigid parts and the cabinet resist contact. Handles can be used from any camera angle. The orange block can be gripped only where the fingers have a clear vertical approach; while supported by its drawer it travels with the drawer. The cabinet and runners stay fixed to the table. No part automatically aligns to a target.

There is one hand. A grasp remains active until release. The controls are:

- `grip`: grasp `front` (red drawer handle), `side` (blue drawer handle), or `token` (orange block). Release one object before gripping another.
- `slide`: move the held drawer by `millimetres`. Positive pulls it outward; negative pushes it inward. Each request travels until completed or stopped by solid contact. Handle widths are about 18 mm; the orange block is 20 mm across.
- `move`: translate a held block by millimetres. `right` is world +X, `up` is world +Y, and `forward` is world +Z (toward the original front). Values may be negative and may be combined. Camera motion does not change these axes. Solid surfaces block the swept movement.
- `release`: open your hand and allow one second for settling.
- `look`: set absolute `azimuth` in degrees (0 front, 90 right, 180 rear, −90 left), `elevation` in degrees, and/or camera `distance` in millimetres. You may freely inspect any side. The starting view is azimuth 22, elevation 24, distance 670.
- `wait`: let `seconds` of simulation pass. `reset` restores the same starting scene while retaining the shared remaining budget and conversation history.

Every grasp, move, drawer slide, release, camera change, wait, and reset is an action. Each reply may contain 1–3 actions. The shared limit is 40 replies. The original prototype supplies the wooden box, drawers, knobs, and shape openings; the internal mechanism is a research adaptation, not a claim about the commercial product.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "$schema": "https://json-schema.org/draft/2020-12/schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"const": "grip"}, "object": {"enum": ["front", "side", "token"], "type": "string"}}, "required": ["action", "object"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "slide"}, "millimetres": {"description": "Relative travel; positive outward, negative inward.", "type": "number"}}, "required": ["action", "millimetres"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "move"}, "forward": {"description": "Millimetres world +Z", "type": "number"}, "right": {"description": "Millimetres world +X", "type": "number"}, "up": {"description": "Millimetres world +Y", "type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "release"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "look"}, "azimuth": {"description": "Absolute orbit degrees", "type": "number"}, "distance": {"description": "Camera distance in millimetres", "maximum": 1300, "minimum": 180, "type": "number"}, "elevation": {"description": "Elevation degrees", "maximum": 85, "minimum": -5, "type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}, "seconds": {"description": "Simulation time", "exclusiveMinimum": 0, "type": "number"}}, "required": ["action", "seconds"], "type": "object"}]}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
