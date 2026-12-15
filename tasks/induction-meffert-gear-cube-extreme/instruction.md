# Task: Meffert's Gear Cube Extreme · Restore every face

Restore the Gear Cube Extreme so that every side has one solid colour and its pieces form a cube.

Inspect it from any direction and turn its faces. Keep the opposite face still while turning the selected face. Turns can stop partway, continue, or reverse. If pieces resist, inspect their positions before continuing.

- `camera` sets azimuth, elevation and optional distance. The initial view shows front, right and lower sides. Azimuth 180 shows the back, and negative elevation shows underneath. Camera movement does not turn the toy.
- `turn` selects a face and gives a relative angle in degrees. Positive means clockwise when looking inward from outside that face. Spatial names select the centre currently nearest that direction in the original scene frame; colour names select the centre with that colour. A face turn does not request colour alignment.
- `wait` advances simulation time. `reset` restores the same initial state using the remaining shared budget.

Prototype: Meffert's Gear Cube Extreme, also called the Anisotropic Gear Cube. This is a short reachable endgame. The coloured pieces, edge gears, ordinary edges and coupled layer movement are reconstructed from photographs and published mechanism descriptions. Dimensions, profiles and clearances are engineering approximations; gearing uses quasi-static kinematic constraints.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"const": "camera"}, "azimuth": {"maximum": 360, "minimum": -360, "type": "number"}, "distance": {"maximum": 600, "minimum": 110, "type": "number"}, "elevation": {"maximum": 85, "minimum": -85, "type": "number"}}, "required": ["action", "azimuth", "elevation"]}, {"additionalProperties": false, "properties": {"action": {"const": "turn"}, "degrees": {"maximum": 1440, "minimum": -1440, "type": "number"}, "face": {"enum": ["left", "right", "lower", "upper", "back", "front", "orange", "red", "yellow", "green", "white", "blue"]}}, "required": ["action", "face", "degrees"]}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}}, "required": ["action"]}], "type": "object"}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
