# Task: Master Magic · Five unlinked rings

# Five unlinked rings

Arrange all twelve panels flat in the W-shaped layout with five separate,
unlinked rings, completing the picture from the printed fragments.

Use `hold` to place one hand on a visible panel and `grip` to grasp a visible
panel with the other hand. Coordinates `x, y` are fractions of the complete
image: `(0, 0)` is the top left and `(1, 1)` is the bottom right.

To begin a fold from a flat position, use `fold` with `x, y` near a visible edge
of the gripped panel and a relative angle `degrees` between −180 and 180.
This selects that edge and attempts one fold. Positive angles begin toward your
viewpoint; negative angles begin away. Small angles are allowed. Panels connected
by the strings may follow, and a requested fold may resist.

While a hinge remains open, continue or reverse it using `fold` with `degrees`
and no coordinates. Its positive direction stays the one established when that
hinge was opened, even if you change the view. Complete the fold to the next flat
position, or reverse it back flat, before choosing a new hinge. Both hands must
still be placed appropriately. Holding and gripping different panels are
separate actions.

`look` changes the viewpoint: `horizontal` and `vertical` are relative angles in
degrees, with positive `vertical` raising the view. `zoom` changes camera distance
in scene millimetres; positive moves closer. `front` restores the initial view.
`release` lets go of both hands, and `wait` leaves the puzzle alone briefly.

This controller performs one hinge motion at a time. Simultaneous multi-hinge
opening or rolling of a loop is outside its scope. Each requested manipulation
finishes before the next action. The puzzle stays in its pose when left alone.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "$schema": "https://json-schema.org/draft/2020-12/schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"const": "hold"}, "x": {"description": "Horizontal fraction of the complete image.", "maximum": 1, "minimum": 0, "type": "number"}, "y": {"description": "Vertical fraction of the complete image.", "maximum": 1, "minimum": 0, "type": "number"}}, "required": ["action", "x", "y"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "grip"}, "x": {"description": "Horizontal fraction of the complete image.", "maximum": 1, "minimum": 0, "type": "number"}, "y": {"description": "Vertical fraction of the complete image.", "maximum": 1, "minimum": 0, "type": "number"}}, "required": ["action", "x", "y"], "type": "object"}, {"additionalProperties": false, "dependentRequired": {"x": ["y"], "y": ["x"]}, "properties": {"action": {"const": "fold"}, "degrees": {"description": "Relative fold angle. For a new hinge, positive begins toward the viewpoint. An open hinge keeps that sign basis through view changes.", "maximum": 180, "minimum": -180, "type": "number"}, "x": {"description": "Horizontal fraction of the complete image.", "maximum": 1, "minimum": 0, "type": "number"}, "y": {"description": "Vertical fraction of the complete image.", "maximum": 1, "minimum": 0, "type": "number"}}, "required": ["action", "degrees"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "look"}, "horizontal": {"description": "Relative horizontal camera rotation in degrees.", "type": "number"}, "vertical": {"description": "Relative vertical camera rotation in degrees; positive raises the view.", "type": "number"}, "zoom": {"description": "Relative camera-distance change in scene millimetres; positive moves closer.", "type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "front"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "release"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}}, "required": ["action"], "type": "object"}]}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
