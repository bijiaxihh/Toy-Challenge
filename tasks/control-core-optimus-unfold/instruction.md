# Task: Restore the complete robot form

Restore the complete humanoid form shown in the small fixed image at the upper right. Keep every part connected. Expose the head and both hands, put the cover and front-wheel panels behind the body, unfold the torso and legs, and separate the feet. Natural small bends are acceptable. This is a held articulation model, not a balance or standing simulation.

Use `move` to turn one joint about one of its own local axes by a signed amount. Angular `delta` is in degrees, from -180 to +180 per action. The head instead translates in millimetres, at most 15 mm per action. Large motions follow the full continuous path; contact stops the part at the last clear position. You can reverse or move other joints. No part is automatically aligned or unfolded.

Joint IDs match the manual part list. The suffix `-1` is the side on the left when looking straight at the front of the humanoid target; suffix `1` is the right side in that view. These names stay attached to the same parts when the body rotates.

| Joint ID | Movable axes | Type and travel |
|---|---|---|
| `head` | y | Up/down translation; 0 to 19 mm travel |
| `cap` | x | Cover hinge; -280 to +10 degrees |
| `fold` | x | Torso-to-pelvis folding hinge; -15 to +100 degrees |
| `waist` | y | Waist hinge; -190 to +190 degrees |
| `shoulder-1`, `shoulder1` | x, y, z | Shoulder ball joints |
| `elbow-1`, `elbow1` | x, y, z | Elbow ball joints |
| `fist-1`, `fist1` | x | Wrist hinges; -10 to +100 degrees |
| `wheelpanel-1`, `wheelpanel1` | x | Front-wheel panel hinges; -10 to +190 degrees |
| `hip-1`, `hip1` | x, y, z | Hip ball joints |
| `knee-1`, `knee1` | x, y, z | Knee ball joints |

The static axis convention in the straight humanoid form is +X toward the right side of its front view, +Y upward and +Z out of its chest toward the viewer. Each joint's axes move with its parent and its own orientation. Positive rotations obey the right-hand rule: about +X, +Y turns toward +Z; about +Y, +Z turns toward +X; about +Z, +X turns toward +Y. Negative amounts reverse those directions. The head's positive Y amount raises it. Hinge limits are mechanical travel bounds, not a readout of the present angles.

Specify the `joint` in `move`, or use `select` first to pick a visible part and then omit `joint`. Selection coordinates x and y are normalized across the whole image, measured rightward and downward from its upper-left corner. Picking the fixed torso or target image leaves selection unchanged. A warm tint identifies the selected movable part; it is not collision or goal feedback.

Use `look` to orbit the whole held toy. Azimuth 0 is front, +90 is its right-side view and 180 is rear; positive elevation looks down from above. Azimuth and elevation are in degrees. Distance is in millimetres, from 115 to 400. The goal image stays fixed. `look` does not move a joint.

You may submit 1 to 3 actions per reply. Every move, look, selection, wait or reset is an ordinary counted action, and all replies share the 40-reply budget. A reply's actions execute in order before the next image. `wait` leaves the toy still; `reset` returns to the same complete vehicle using the remaining budget. Only images reveal the current pose and the consequences of contact.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "oneOf": [{"additionalProperties": false, "allOf": [{"if": {"properties": {"joint": {"const": "head"}}, "required": ["joint"]}, "then": {"properties": {"axis": {"const": "y"}, "delta": {"maximum": 15, "minimum": -15}}}}, {"if": {"properties": {"joint": {"enum": ["cap", "fold", "fist-1", "fist1", "wheelpanel-1", "wheelpanel1"]}}, "required": ["joint"]}, "then": {"properties": {"axis": {"const": "x"}}}}, {"if": {"properties": {"joint": {"const": "waist"}}, "required": ["joint"]}, "then": {"properties": {"axis": {"const": "y"}}}}], "properties": {"action": {"const": "move"}, "axis": {"enum": ["x", "y", "z"]}, "delta": {"maximum": 180, "minimum": -180, "not": {"maximum": 0.000999, "minimum": -0.000999}, "type": "number"}, "joint": {"enum": ["head", "cap", "fold", "waist", "shoulder-1", "elbow-1", "fist-1", "wheelpanel-1", "hip-1", "knee-1", "shoulder1", "elbow1", "fist1", "wheelpanel1", "hip1", "knee1"]}}, "required": ["action", "axis", "delta"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "look"}, "azimuth": {"maximum": 180, "minimum": -180, "type": "number"}, "distance": {"maximum": 400, "minimum": 115, "type": "number"}, "elevation": {"maximum": 80.214, "minimum": -80.214, "type": "number"}}, "required": ["action", "azimuth", "elevation"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "select"}, "x": {"maximum": 1, "minimum": 0, "type": "number"}, "y": {"maximum": 1, "minimum": 0, "type": "number"}}, "required": ["action", "x", "y"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}}, "required": ["action"], "type": "object"}]}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
