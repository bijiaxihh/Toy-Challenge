# Task: The X · Columbus Egg

Align all five red portions in the egg's small window, then leave the egg standing unsupported on its rounded base, with its pointed end up.

Use image coordinates to grasp the shell or rotating base with either hand. Hold the shell with one hand and the base with the other to twist. The base turns clockwise when viewed from its rounded end; each of its ten detents is 36 degrees. You may make partial turns or turn through any clockwise angle. A turn retains the same hand grip throughout; release and grasp again when you want a new grip.

Grasp coordinates are normalized: x=0 is the image's left edge, x=1 its right edge, y=0 its top, and y=1 its bottom.

Your hands cannot move through the table. Lift the held egg when a turn needs more clearance; lifting is an explicit pose action with a positive height.

The slider on the other side has upper, middle, and lower positions. Move it with a free hand, or with the holding thumb when that grip is near the slider. You can look around the egg, regrip it, turn it over, or try standing it at any time. Move the held egg with an explicit tilt, axial roll, azimuth, or position. A tilt of 0 degrees is upright, 90 is sideways, and 180 is inverted. Height is the distance above the table's contact position.

Slider position is in millimetres: +1.8 is up, 0 is middle, and −1.8 is down. Intermediate slider positions are also allowed. Pose x/z and height are in millimetres; x runs right across the table and positive z runs toward the initial viewer. Roll rotates around the egg's own long axis; yaw rotates its tilted axis around the table's vertical. Pose angles are in degrees. Omitted pose fields retain their current values.

Look yaw=0 views the initial window side; yaw=180 views the opposite side. Positive yaw moves toward the table's right. Elevation is degrees above the table, and distance is millimetres from the egg's center.

The egg is a reconstructed physical puzzle. A normal physical reset is possible by inverting a solved egg and scrambling it. The episode reset returns to the same initial scene and uses the shared remaining budget.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"const": "wait"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "look"}, "distance": {"maximum": 500, "minimum": 65, "type": "number"}, "elevation": {"maximum": 85, "minimum": -85, "type": "number"}, "yaw": {"type": "number"}}, "required": ["action", "yaw", "elevation", "distance"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "grasp"}, "hand": {"enum": ["L", "R"]}, "x": {"maximum": 1, "minimum": 0, "type": "number"}, "y": {"maximum": 1, "minimum": 0, "type": "number"}}, "required": ["action", "hand", "x", "y"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "release"}, "hand": {"enum": ["L", "R"]}}, "required": ["action", "hand"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "twist"}, "degrees": {"minimum": 0, "type": "number"}}, "required": ["action", "degrees"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "slide"}, "position": {"maximum": 1.8, "minimum": -1.8, "type": "number"}}, "required": ["action", "position"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "pose"}, "degrees": {"type": "number"}, "height": {"minimum": 0, "type": "number"}, "roll": {"type": "number"}, "x": {"type": "number"}, "yaw": {"type": "number"}, "z": {"type": "number"}}, "required": ["action", "degrees"], "type": "object"}]}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 12 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
