# Task: Turing Tumble · Repair the copier

Repair this Turing Tumble machine so that one press of the **blue lever** copies register **A** into register **B**, leaves A unchanged, and finishes with a ball held in an interceptor. It must work for either initial direction of each register, including when their directions already match.

**A and B name two fixed peg locations, not particular pieces.** In the starting view, A is the peg of the **uppermost purple gear bit in the left gear assembly**. B is the peg of the **lowest purple gear bit in the right gear assembly**. Keep a usable gear bit at each register peg. All pieces may be inspected, moved, replaced by equivalent pieces, or rearranged.

Success requires a completed autonomous run on your board and four physical checks of the same setup:

| Initial A | Initial B | Required final A | Required final B |
| --- | --- | --- | --- |
| Left | Left | Left | Left |
| Left | Right | Left | Left |
| Right | Left | Right | Right |
| Right | Right | Right | Right |

Each check starts from a copy of the complete arrangement and moving-part settings you chose immediately before your latest clean start. Only A and B are preset, using the same normal coupled turns available to you; both requested directions must actually be reachable independently. All other settings—including the ordinary blue bit—begin exactly as you left them before that start. For each check, the balls are recollected, the blue lever is pressed once, and the same ball physics advances for **30 simulated seconds**. Each case must complete and retain the required output within that time. No particular construction, probing history or repair order is required.

You may drop trial balls anywhere on the board and take parts apart while investigating. Refill before a fresh autonomous run. Refilling recollects the balls and empties the tray; it preserves your parts and their settings. During the autonomous run, let the machine finish without changing it or releasing another ball. Looking and waiting are allowed.

Use image coordinates from 0 to 1. `pick` lifts an exposed part; `place` inserts the held part onto the indicated board peg. `park` puts a held part at a clear image point beside the board. Parts must have a clear path along the peg when being removed or inserted. `turn` tips the indicated moving part, whether **mounted, held or parked**, or reverses a green ramp. Connected parts move together. `probe` drops a ball of the selected color at the indicated point. `look` adds the supplied `yaw` and `pitch` changes in degrees; `zoom` is relative, with positive values moving closer. Each action advances the toy by 0.25 seconds.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "additionalProperties": false, "properties": {"action": {"enum": ["pick", "place", "turn", "probe", "look", "start", "refill", "park", "wait"]}, "color": {"enum": ["blue", "red"]}, "pitch": {"maximum": 45, "minimum": -45, "type": "number"}, "x": {"maximum": 1, "minimum": 0, "type": "number"}, "y": {"maximum": 1, "minimum": 0, "type": "number"}, "yaw": {"maximum": 75, "minimum": -75, "type": "number"}, "zoom": {"maximum": 0.5, "minimum": -0.5, "type": "number"}}, "required": ["action"], "type": "object"}, {"not": {"anyOf": [{"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}, {"required": ["noop"], "type": "object"}]}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "description": "Keep the current controls and advance exactly one fixed observation interval.", "properties": {"noop": {"const": true}}, "required": ["noop"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: fixed, interval 0.25 s.
Reply with exactly one action per observation. Simulation time is paused while you think and while requests are in transit or retried. After your action is submitted, the scene advances 0.25 simulated seconds before the next observation, even if the action is still busy or is rejected by the toy. Use {"noop":true} to keep the current controls and advance the same interval. Reset returns to the initial scene at time zero. Unparseable replies and actions that fail the schema do not reach the toy and do not advance time; they still cost budget.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
