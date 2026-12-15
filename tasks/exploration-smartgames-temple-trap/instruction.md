# Task: Temple Trap · Two explorers, one move

Guide BOTH green explorers out through the gold OUT openings together. They start together in the southeast corner, on opposite faces of one shared sliding board. Reach the diagonally opposite northwest corner and walk out through its OUT openings.

A walk command moves both explorers in the same fixed board direction. Each follows the floor and stairs on its own face. The step only happens when BOTH faces have matching corridor openings at the appropriate height; if either face has a wall, a missing tile or a height mismatch, neither explorer moves. They cannot move independently or cross through the board.

There are eight double-sided sliding pieces and one vacancy. Moving a piece changes both faces together. The occupied physical piece is locked. Other pieces may slide into the adjacent vacancy only while BOTH explorers are parked at lower-floor sockets; a stair's lower landing is a parking position. While either explorer is on an upper floor, continue walking to a suitable parking position before sliding. Pieces never rotate independently.

This synchronized double-sided version is a research adaptation of Temple Trap. Flipping the assembly reveals the other face and mirrors left and right in the image, while the physical arrangement and explorers' shared cell remain unchanged. Directions are the N/E/S/W markings on the board, not the screen. Each explorer can be at a different height while sharing the same square.

Controls:
- `walk`: move both explorers one corridor segment north, east, south or west. The final step must carry both out through their corresponding OUT openings.
- `slide`: click a visible tile using normalized image coordinates to slide it one square into the vacancy, subject to the parking and occupancy rules.
- `flip`: turn the board over to inspect the opposite surface.
- `look`: change the camera orbit/elevation in degrees; positive zoom moves closer.
- `front`: restore the initial camera while keeping the current face upward. `wait` lets time pass.

You may freely inspect, move backward, and rearrange legal pieces. A connected layout alone is not completion: both explorers must actually leave together.

## Action schema (one action)
{"$schema": "https://json-schema.org/draft/2020-12/schema", "anyOf": [{"allOf": [{"$id": "urn:toychest:package-action-schema", "$schema": "https://json-schema.org/draft/2020-12/schema", "oneOf": [{"additionalProperties": false, "properties": {"action": {"const": "slide"}, "x": {"description": "Normalized image x of the chosen tile.", "maximum": 1, "minimum": 0, "type": "number"}, "y": {"description": "Normalized image y of the chosen tile.", "maximum": 1, "minimum": 0, "type": "number"}}, "required": ["action", "x", "y"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "walk"}, "direction": {"description": "Move BOTH explorers one adjacent cell in the fixed board direction. Both face passages must connect at their respective heights.", "enum": ["north", "east", "south", "west"], "type": "string"}}, "required": ["action", "direction"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "look"}, "horizontal": {"description": "Change camera orbit in degrees.", "type": "number"}, "vertical": {"description": "Change camera elevation in degrees.", "type": "number"}, "zoom": {"description": "Distance closer in tile-width units.", "type": "number"}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "front", "description": "Restore the initial camera without changing which face is up."}}, "required": ["action"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "wait"}, "duration": {"description": "Simulation seconds.", "exclusiveMinimum": 0, "type": "number"}}, "required": ["action", "duration"], "type": "object"}, {"additionalProperties": false, "properties": {"action": {"const": "flip", "description": "Turn the whole board to view the other face. Both explorers keep their shared cell and their own surface."}}, "required": ["action"], "type": "object"}]}, {"not": {"properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}}]}, {"additionalProperties": false, "description": "Restart the same seeded scene; costs one action, preserves history and remaining budgets.", "properties": {"action": {"const": "reset"}}, "required": ["action"], "type": "object"}]}

## Budget
40 steps (replies) at most, shared across resets after a failure.
Clock: action.
When the decision/action budget is exhausted, no further commands or model replies are allowed. Existing controls and grips remain unchanged while the host advances the scene in 0.25-second intervals for up to 30 additional simulated seconds, stopping at task success or failure. This passive outcome settlement does not consume steps or actions and never releases, stops, retrieves, or resets anything for you.
