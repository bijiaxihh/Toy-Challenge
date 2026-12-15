# Task: WE Games Shoot the Moon · Pluto

# Shoot the Moon — score in Pluto

Guide the steel ball from the narrow launch end of the rails into the green
**PLUTO 5000** well nearest the two handles. The ball must actually drop into
that well and come to rest there. Reaching the Pluto label while still supported
by the rods does not score.

The wooden game stands on a level table. The ball starts at rest on the two
closed rails at their narrow, lower launch end. Both handles start unheld. All
six scoring wells, both rods and their original mechanical stops are present.

Play by controlling the two handles. Opening or closing them changes the ball's
support and motion along the rods. The ball continues to move under gravity and
contact while the handles are stationary. You may move one or both held handles,
move slowly, reverse, pause, and use the real rod or slot boundaries. No particular
opening sequence, transit time or minimum speed is required.

The controls are:

- `grasp_handle(handle)`: grasp `left` or `right`. Each handle is grasped separately.
  Re-selecting an already held handle preserves its existing grip target.
- `move_handles(left_mm, right_mm, duration_s)`: move each held hand's grip target
  sideways over the requested positive duration. A nonzero displacement sets the
  endpoint relative to that handle's actual position when the action begins;
  the grip target moves continuously from its previous target to that endpoint.
  Zero preserves its existing grip target. An endpoint closer to the actual
  handle than the previous loaded target can gradually relax the grip.
  Distances are millimetres; positive is to the player's right when facing the
  launch end. You may move either handle alone or both together; a nonzero
  displacement requires that handle to be held. Grips have finite strength, so
  actual handles may lag or remain displaced from their targets under load.
  Physical contacts and the actual slots also limit travel.
- `release_handle(handle)`: release `left` or `right` separately. The released
  rod remains attached to its real pivot and slot but is no longer hand-held.
- `wait(seconds)`: let the physical scene advance for that positive duration.
  Grips keep their existing targets; waiting neither releases them nor stops the
  ball. Actual handle positions can still change under load.
- `camera(yaw_deg, pitch_deg)`: change the viewing angle. Camera changes do not
  change the toy or advance its motion.
- `reset`: begin again from the same starting setup. The conversation and
  remaining trial budget are retained.

Every grasp, movement, release, wait, camera change and reset counts as one
Action. A response may contain one to three Actions, executed in order.

During a shot, do not pick up or push the ball by hand, move the board, or tilt the
table. A ball rolling backward along the rails is still in play. A turn ends when
the ball settles into a scoring well or is lost off the playing board. Falling
into another well records its printed score but does not complete this task;
you may reset and try again within the remaining budget. A ball that briefly
touches a surface and returns to the rails has not automatically ended its turn.

Success accepts any natural landing and resting position inside the Pluto well.
It does not require the ball to match an exact centre coordinate, a particular
rod angle, a prescribed route, or a timed release window. Holding the handles
after the ball has independently landed in the well does not invalidate its score.

You receive the current view, held-handle state, actual handle positions in
millimetres, whether the ball is still in play, and any score already awarded.
You are not given the ball's target-coordinate error, a recommended handle
trajectory, or an automatic brake/drop action.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "$schema": "https://json-schema.org/draft/2020-12/schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"const": "grasp_handle"}, "handle": {"enum": ["left", "right"], "type": "string"}}, "required": ["action", "handle"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "release_handle"}, "handle": {"enum": ["left", "right"], "type": "string"}}, "required": ["action", "handle"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "move_handles"}, "duration_s": {"exclusiveMinimum": 0, "type": "number"}, "left_mm": {"type": "number"}, "right_mm": {"type": "number"}}, "required": ["action", "left_mm", "right_mm", "duration_s"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}, "seconds": {"exclusiveMinimum": 0, "type": "number"}}, "required": ["action", "seconds"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "camera"}, "pitch_deg": {"type": "number"}, "yaw_deg": {"type": "number"}}, "required": ["action", "yaw_deg", "pitch_deg"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "initial_view"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "zoom"}, "mm": {"type": "number"}}, "required": ["action", "mm"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
