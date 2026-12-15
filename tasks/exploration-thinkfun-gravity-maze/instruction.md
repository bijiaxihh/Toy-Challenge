# Task: Gravity Maze · Reach the red cup

Guide a steel ball from the yellow tower into the red cup, where it must come to
rest. The yellow tower and red cup are fixed. You may move the green and purple
towers and launch the ball again after an unsuccessful attempt.

Use `pick` to lift a movable tower. While holding it, `turn` rotates it by the
specified number of quarter-turns about a world axis: X is left/right, Y is
vertical, and Z points toward the front of the board. `place` selects a board
location. Columns and rows are numbered 0–3 from left to right and rear to front,
respectively. For a horizontal tower, select the rear-left square of its occupied
footprint. `rack` sets the held tower outside the board. A placement that overlaps
another tower or extends outside the board is rejected.

`look` changes the camera. Azimuth 0 looks from the front; positive azimuth moves
toward the right side. Elevation is measured above the board in degrees; distance
is in metres. Unspecified camera parameters retain their current values.

Actions run in order and each manipulation finishes before the next action or
observation. Picking takes 0.35 seconds, each turn request takes 0.25 seconds,
and placement takes 0.60 seconds. `look` changes the view without advancing time;
`wait` advances 0.25 seconds of ball motion. `launch` recovers any previous ball
and releases it above the yellow tower once both movable towers have been set
down. The ball continues moving during manipulations, waits, and the host's
passive outcome settlement. Ordinary `reset` restores the initial scene using
the remaining shared budget.

This is a research adaptation of a gravity-maze toy. The ball follows the actual
channel surfaces under gravity. Geometry and material values are engineering
approximations, described in the sources directory; no particular assembly or
viewing sequence is required for success.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"const": "pick"}, "piece": {"enum": ["green", "purple"], "type": "string"}}, "required": ["action", "piece"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "turn"}, "axis": {"enum": ["x", "y", "z"], "type": "string"}, "turns": {"enum": [-2, -1, 1, 2], "type": "integer"}}, "required": ["action", "axis", "turns"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "place"}, "column": {"maximum": 3, "minimum": 0, "type": "integer"}, "row": {"maximum": 3, "minimum": 0, "type": "integer"}}, "required": ["action", "column", "row"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "look"}, "azimuth": {"maximum": 360, "minimum": -360, "type": "number"}, "distance": {"maximum": 0.85, "minimum": 0.25, "type": "number"}, "elevation": {"maximum": 88, "minimum": 5, "type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "rack"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "launch"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}}, "required": ["action"], "type": "object"}]}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
