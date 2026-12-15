# Task: TOMY Mr. Mouth · Feed from all four flipping arms

# Feed all four flies from their own flipping arms

Put the blue, red, yellow and green flies wholly inside the moving frog bowl. They must remain physically supported after landing. Any order is allowed.

All four flies start on their own flipping hands. All four hands have the same response during this game. Observe the press, spring return and flight produced by your actions, and use that response from the other arm directions.

- `{"action":"launch","arm":"blue"}` performs a standard press and release of the blue flipping hand. Replace `blue` with `red`, `yellow` or `green` to use that hand. Direction and stroke are fixed. The physical spring hand throws its fly through contact; the frog continues turning, opening, closing and moving vertically throughout the press, spring return and flight. Pressing an unavailable hand does not queue a later shot.
- `{"action":"retrieve","arm":"blue"}` carries that hand's missed fly back after it has stopped. The visible retrieving hand takes time, carries one fly at a time, and leaves the frog moving. A fly already inside the bowl is not retrieved. The green fly can also be retrieved and flipped if it remains reachable. A required fly lost beyond the tabletop ends this attempt.
- `{"action":"wait"}` advances the toy without starting another operation.

Work out how the standard flip and the moving head interact, then use the other arms. Their flies approach from different sides. Current opening alone does not show what the opening will be during arrival. Contact with the lid is not automatically a failure: rebounds and flies resting on other flies are allowed. Touching the bowl or resting on its rim does not count as a complete catch.

Each action advances exactly 0.25 simulated seconds. The scene pauses during observation and thinking. Submit one action per reply. All waits, missed presses, retrievals and resets share the 40-step budget. Reset returns to the same scene without replenishing the budget.

This cooperative four-arm endgame is a research adaptation of TOMY Mr. Mouth T7067US (official age 5+). The original toy has four flipping arms, plastic flies, and a rotating, opening frog head. This version adds flexible green cheek membranes joining the jaws and a motorized lifting base. Geometry, material response, motor timing and the standardized pressing movement are engineering approximations; no manufacturer dimensions or child-performance claims are made.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"enum": ["launch", "retrieve"]}, "arm": {"enum": ["blue", "red", "yellow", "green"]}}, "required": ["action", "arm"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}}, "required": ["action"], "type": "object"}]}, {"not": {"anyOf": [{"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}, {"required": ["noop"], "type": "object"}]}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "description": "Keep the current controls and advance exactly one fixed observation interval.", "properties": {"noop": {"const": true}}, "required": ["noop"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: fixed, interval 0.25 s.
Reply with exactly one action per observation. Simulation time is paused while you think and while requests are in transit or retried. After your action is submitted, the scene advances 0.25 simulated seconds before the next observation, even if the action is still busy or is rejected by the toy. Use {"noop":true} to keep the current controls and advance the same interval. Reset returns to the initial scene at time zero. Unparseable replies and actions that fail the schema do not reach the toy and do not advance time; they still cost budget.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
