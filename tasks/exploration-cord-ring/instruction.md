# Task: Cord & Ring · One-pass mechanics preview

Remove the metal ring completely from the toy. Leave all parts intact. Finish
with the ring released and at rest for at least 0.25 seconds.

Choose a hand with the `hand` field. `grab` grasps the nearest visible movable
surface at image coordinates `x,y`, each from 0 to 1 (left to right, top to bottom).
Both hands can hold different pieces. `release` opens the chosen hand.

`move` displaces the chosen hand's current target by `dx,dy,dz` millimeters and
rotates its held piece by `rx,ry,rz` degrees about the fixed world axes, applied
in X, then Y, then Z order. Initially +X is right, +Y up and +Z toward the viewer.
Those axes stay fixed when the camera moves. Translation and rotation may be
combined in one action. `duration` is the motion's duration in seconds, default
0.75. The hand applies a finite force: a blocked piece may not reach its target.
Each move runs for its requested duration before the next action. Pieces remain
subject to gravity and contact while held or released.

`look` changes the camera by relative `horizontal` and `vertical` angles in degrees.
Positive horizontal orbits toward the right side; positive vertical raises the
viewpoint. `wait` leaves all controls unchanged and advances at least 0.25 seconds.
Camera, grasp and release actions also advance at least 0.25 seconds; moves run
for their requested duration. The next action starts on a 0.02-second clock
boundary after completion. Thinking time is paused. You may submit 1 to 3 actions per
reply; they finish in order before the next image. Each reply uses one of the
40 shared steps. You may reset to the original scene using the remaining budget;
resetting does not replenish it.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"const": "grab"}, "hand": {"enum": ["left", "right"]}, "x": {"maximum": 1, "minimum": 0, "type": "number"}, "y": {"maximum": 1, "minimum": 0, "type": "number"}}, "required": ["action", "hand", "x", "y"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "move"}, "duration": {"maximum": 3, "minimum": 0.25, "type": "number"}, "dx": {"maximum": 600, "minimum": -600, "type": "number"}, "dy": {"maximum": 600, "minimum": -600, "type": "number"}, "dz": {"maximum": 600, "minimum": -600, "type": "number"}, "hand": {"enum": ["left", "right"]}, "rx": {"maximum": 180, "minimum": -180, "type": "number"}, "ry": {"maximum": 180, "minimum": -180, "type": "number"}, "rz": {"maximum": 180, "minimum": -180, "type": "number"}}, "required": ["action", "hand"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "release"}, "hand": {"enum": ["left", "right"]}}, "required": ["action", "hand"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "look"}, "horizontal": {"maximum": 180, "minimum": -180, "type": "number"}, "vertical": {"maximum": 90, "minimum": -90, "type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}}, "required": ["action"], "type": "object"}]}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
