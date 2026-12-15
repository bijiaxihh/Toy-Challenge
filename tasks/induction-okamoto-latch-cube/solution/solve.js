// Ordinary clicks inside visible faces and relative camera orbits.
const actions = [
  {"action": "turn", "x": 0.7, "y": 0.59, "degrees": -90},
  {"action": "turn", "x": 0.5, "y": 0.24, "degrees": -180},
  {"action": "turn", "x": 0.7, "y": 0.59, "degrees": -90},
  {"action": "turn", "x": 0.35, "y": 0.64, "degrees": -270},
  {"action": "look", "horizontal": -180, "vertical": 0},
  {"action": "turn", "x": 0.35, "y": 0.64, "degrees": 270},
  {"action": "turn", "x": 0.7, "y": 0.59, "degrees": 270},
  {"action": "look", "horizontal": -70, "vertical": 0},
  {"action": "turn", "x": 0.3, "y": 0.59, "degrees": 90},
  {"action": "turn", "x": 0.65, "y": 0.64, "degrees": -90},
  {"action": "look", "horizontal": -180, "vertical": 0},
  {"action": "turn", "x": 0.65, "y": 0.64, "degrees": 90},
  {"action": "turn", "x": 0.3, "y": 0.59, "degrees": -180},
  {"action": "look", "horizontal": -180, "vertical": 0},
  {"action": "turn", "x": 0.3, "y": 0.59, "degrees": 180},
];

export default {next(_snapshot, context) { return actions[context.step - 1] ?? null; }};
