# Task: Jenga · 54-block irregular load-choice turn

# Complete one turn of the 54-block irregular Jenga tower

The tower contains all 54 blocks in a 27-row late-game arrangement. Complete one legal
turn: choose and fully remove one eligible block, then put that same block into the
current top row, parallel to its existing block. Either open side is allowed. Release it and leave the tower
standing for 10 seconds. Any legal block choice that succeeds is accepted.

Choose a block below row 26. Use only one hand at a time. Either hand may be used, but release it before using
the other hand. Do not remove a block from the highest complete layer or the
incomplete layer above it. You may gently test blocks, change your choice, and
restore blocks that you moved but did not use. Support and stability determine the
outcome; there is no named target block.

Each wooden block is approximately 75 × 25 × 15 mm. Blocks have weight and
friction. Pulling a load-bearing block can bring down the tower. If another block
falls from its level or the tower collapses, the attempt ends. Dropping the block
you are moving does not by itself end the attempt; you may recover it. Moving a
block out without placing it on top is not a completed turn. The starting position
is a self-authored irregular game middle with all 54 blocks. Its nominal dimensions and settled row offsets are explicit engineering approximations; it is not an exact reconstruction of the earlier pictured tower. The removal and replacement
that this task asks you to perform have not been done.

You have a left and a right hand. Set `hand` on actions to choose one; the default
is the selected hand, initially right. `hand` changes that selection without moving
an object. A hand holds at most one object.

## Manipulation

You see the toy on a table in a 960 × 720 image. There are no coordinate overlays.
Use `pick` with normalized image coordinates `x` and `y` between 0 and 1; (0,0) is
the top-left. Select a visible solid surface. The closest surface occludes objects
behind it. A hand continues holding its object until `release`.

`move` requests a straight relative translation of the held object: `right` is
millimetres along world +X, `lift` is millimetres upward (+Y), and `away` is
millimetres along world -Z (away from the initial front side of the table).
Negative values reverse these directions. `pitch`, `yaw`, and `roll` are degrees
about fixed world +X, +Y, and +Z, respectively, using the right-hand rule. Positive
yaw is counterclockwise viewed from above. Omitted components are zero. A move may
include a rotation. With several rotation components, the endpoint uses Y-X-Z Euler
composition and the object follows a continuous shortest rotation to that endpoint.
A single-axis request follows the entire signed angle, including multiple full turns.
`rotate` makes the same rotation without a translation request. Optional `duration` sets the seconds for that one continuous movement, with no hidden path segments.

Requests have no per-action displacement or turn cap. Larger requests take longer;
all intermediate contact and gravity are simulated. The hand applies limited force,
so obstacles can stop or deflect a requested motion. A blocked move is recoverable:
look at the resulting pose and adjust or retreat. Objects are not teleported or
snapped to a task solution.

`look` orbits the camera by `horizontal` and `vertical` degrees and adjusts distance
with `zoom` (millimetres closer; negative moves farther). `front` restores the initial
view. Camera changes do not change the world action axes. `wait` advances `duration`
seconds, with no per-action duration cap. `release` opens one hand and simulates
0.4–0.5 seconds of natural settling; use `wait` for additional settling.

Every pick, move, rotation, release, wait and camera request is an action.

The ten-second hands-empty interval allows natural small motion; there is no
near-zero velocity requirement. Tested pieces may remain slightly displaced
within their original supported row; restoring an exact author coordinate is
not required. A second piece left outside its original supported row does not
complete a one-block turn.

Use `reset` to restore this same starting arrangement and empty the hand while
keeping the remaining model budget and conversation. Reset is an Action.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "$schema": "https://json-schema.org/draft/2020-12/schema", "description": "Physical requests, no per-action travel, turn or wait cap. Collision can block motion.", "oneOf": [{"additionalProperties": false, "properties": {"action": {"const": "pick"}, "hand": {"description": "Hand to use. Default is the selected hand, initially right.", "enum": ["left", "right"], "type": "string"}, "x": {"description": "Normalized image x, left=0, right=1.", "maximum": 1, "minimum": 0, "type": "number"}, "y": {"description": "Normalized image y, top=0, bottom=1.", "maximum": 1, "minimum": 0, "type": "number"}}, "required": ["action", "x", "y"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "move"}, "away": {"description": "Millimetres along world -Z, away from the initial front view.", "type": "number"}, "duration": {"description": "Seconds for this one continuous movement; no waiting or hidden waypoints.", "exclusiveMinimum": 0, "type": "number"}, "hand": {"description": "Hand to use. Default is the selected hand, initially right.", "enum": ["left", "right"], "type": "string"}, "lift": {"description": "Millimetres upward (+Y).", "type": "number"}, "pitch": {"description": "Degrees about world +X.", "type": "number"}, "right": {"description": "Millimetres along world +X; negative is opposite.", "type": "number"}, "roll": {"description": "Degrees about world +Z.", "type": "number"}, "yaw": {"description": "Degrees about world +Y.", "type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "rotate"}, "duration": {"description": "Seconds for this one continuous movement; no waiting or hidden waypoints.", "exclusiveMinimum": 0, "type": "number"}, "hand": {"description": "Hand to use. Default is the selected hand, initially right.", "enum": ["left", "right"], "type": "string"}, "pitch": {"description": "Degrees about world +X.", "type": "number"}, "roll": {"description": "Degrees about world +Z.", "type": "number"}, "yaw": {"description": "Degrees about world +Y.", "type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "release"}, "hand": {"description": "Hand to use. Default is the selected hand, initially right.", "enum": ["left", "right"], "type": "string"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "hand"}, "hand": {"description": "Hand to use. Default is the selected hand, initially right.", "enum": ["left", "right"], "type": "string"}}, "required": ["action", "hand"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}, "duration": {"description": "Simulation seconds.", "exclusiveMinimum": 0, "type": "number"}}, "required": ["action", "duration"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "look"}, "horizontal": {"description": "Orbit degrees, positive toward world +X.", "type": "number"}, "vertical": {"description": "Elevation change in degrees.", "type": "number"}, "zoom": {"description": "Millimetres closer to the table; negative moves farther away.", "type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "front"}}, "required": ["action"], "type": "object"}]}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
