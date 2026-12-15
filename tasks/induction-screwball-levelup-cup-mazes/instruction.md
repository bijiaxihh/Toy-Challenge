# Task: TOMY Screwball Scramble Level Up · Cup and floating mazes: precision course

Guide the steel ball from the low pink throwing cup onto the dark sloped connector just beyond the pink floating maze’s right outlet. The whole ball must fit over the connector while its floor supports it. The blue saw bridge below is a separate piece.

The pink rotary knob moves the cup arm around its oblique axle. The cup can swing on the arm and contact a fixed stop. The yellow slider drives both floating mazes through one mechanical linkage. The blue button moves other coupled parts. You cannot pick up the ball.

- `turn` requests a knob change in `degrees` over `duration` seconds. Positive turns raise the arm from its start.
- `slide` requests a slider `position` between −20 and +20 mm over `duration` seconds. Both drives exert finite force.
- `press` sets button `depth` from 0 to 14 mm over `duration` seconds. `wait` maintains the settings for its `duration` in seconds.
- `look` orbits the camera in degrees and zooms in millimetres; `front` restores the starting view. You may preset, reverse, rock the trays, use their rims or take a legal bounce. Every physical arrival on the connector counts.

A fall to the base ends the attempt. Reset restores the same start and retains spent steps and history. Each response may contain 1–3 actions within the shared 40-step budget.

This research course is based on TOMY Screwball Scramble Level Up. The amber upturned pieces are experimental clip-on takeoff ramps with different shapes: the yellow ramp extends farther from its pivot, and the pink ramp curls up more sharply. They and the changed linkage gain are not features claimed for the retail toy. The 14 mm ball, hidden drive, material properties and dimensions are engineering approximations.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "$schema": "https://json-schema.org/draft/2020-12/schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"const": "turn"}, "degrees": {"type": "number"}, "duration": {"exclusiveMinimum": 0, "type": "number"}}, "required": ["action", "degrees", "duration"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "slide"}, "duration": {"exclusiveMinimum": 0, "type": "number"}, "position": {"type": "number"}}, "required": ["action", "position", "duration"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "press"}, "depth": {"type": "number"}, "duration": {"exclusiveMinimum": 0, "type": "number"}}, "required": ["action", "depth", "duration"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}, "duration": {"exclusiveMinimum": 0, "type": "number"}}, "required": ["action", "duration"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "look"}, "horizontal": {"type": "number"}, "vertical": {"type": "number"}, "zoom": {"type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "front"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "select"}, "control": {"enum": ["rotary", "slider", "button"]}}, "required": ["action", "control"], "type": "object"}]}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
