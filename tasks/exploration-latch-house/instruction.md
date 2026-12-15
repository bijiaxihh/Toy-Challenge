# Task: Latch House · Bring the orange block outside

Bring the orange block out of the house and release it into the blue tray. It must rest there without being held.

The doors swing on hinges. The blue and green handles operate vertical sliders; the gold handle above the main door operates a horizontal sliding bar. Solid parts stop at contact. They can be moved again in either direction. You may look around the whole house.

Controls:
- `look`: absolute camera azimuth (0° front, +90° right, −90° left, 180° back), elevation, distance and optional focus height, in millimetres. The camera can inspect the same objects from any angle.
- `door`: choose `main` or `side` and a signed number of degrees; positive opens, negative closes. Hinges have physical travel stops.
- `slide`: choose `blue`, `green` or `bar` and a signed amount in millimetres. Positive moves the blue/green slider upward or the gold bar toward the house's right (+x). Negative reverses it.
- `grasp`: reach toward the orange block from in front of the house. The hand needs a clear path. A small pale grip marker appears above a held block.
- `move`: move the held block by `dx`, `dy`, `dz` millimetres. +x is right, +y up, +z toward the front. Movement stops at contact.
- `release`, or `wait` for a chosen number of seconds.

The shell is about 160 mm wide. The blue slider travels about 20 mm and the green slider about 40 mm. The block is about 26 mm wide. Reset restores the same arrangement and uses the shared remaining budget.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"const": "look"}, "azimuth": {"maximum": 360, "minimum": -360, "type": "number"}, "distance": {"maximum": 700, "minimum": 180, "type": "number"}, "elevation": {"maximum": 85, "minimum": -10, "type": "number"}, "height": {"maximum": 160, "minimum": 10, "type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "door"}, "degrees": {"maximum": 120, "minimum": -120, "type": "number"}, "part": {"enum": ["main", "side"]}}, "required": ["action", "part", "degrees"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "slide"}, "amount": {"maximum": 120, "minimum": -120, "type": "number"}, "part": {"enum": ["blue", "green", "bar"]}}, "required": ["action", "part", "amount"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "grasp"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "move"}, "dx": {"maximum": 250, "minimum": -250, "type": "number"}, "dy": {"maximum": 200, "minimum": -200, "type": "number"}, "dz": {"maximum": 250, "minimum": -250, "type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "release"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}, "seconds": {"maximum": 30, "minimum": 0.25, "type": "number"}}, "required": ["action"], "type": "object"}]}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
