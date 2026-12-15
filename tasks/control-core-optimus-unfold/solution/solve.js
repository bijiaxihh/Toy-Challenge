// One public action per round. Restore both forearm fronts before unfolding the hands.
const actions = [
  {
    "action": "look",
    "azimuth": 135,
    "elevation": 15
  },
  {
    "action": "move",
    "joint": "elbow-1",
    "axis": "x",
    "delta": -3
  },
  {
    "action": "move",
    "joint": "elbow1",
    "axis": "x",
    "delta": -3
  },
  {
    "action": "move",
    "joint": "fold",
    "axis": "x",
    "delta": -90
  },
  {
    "action": "move",
    "joint": "shoulder-1",
    "axis": "z",
    "delta": -45
  },
  {
    "action": "move",
    "joint": "shoulder1",
    "axis": "z",
    "delta": 45
  },
  {
    "action": "move",
    "joint": "wheelpanel-1",
    "axis": "x",
    "delta": 180
  },
  {
    "action": "move",
    "joint": "wheelpanel1",
    "axis": "x",
    "delta": 180
  },
  {
    "action": "move",
    "joint": "hip-1",
    "axis": "z",
    "delta": -10
  },
  {
    "action": "move",
    "joint": "waist",
    "axis": "y",
    "delta": -180
  },
  {
    "action": "move",
    "joint": "cap",
    "axis": "x",
    "delta": -180
  },
  {
    "action": "move",
    "joint": "cap",
    "axis": "x",
    "delta": -90
  },
  {
    "action": "move",
    "joint": "head",
    "axis": "y",
    "delta": 15
  },
  {
    "action": "move",
    "joint": "head",
    "axis": "y",
    "delta": 4
  },
  {
    "action": "move",
    "joint": "elbow-1",
    "axis": "x",
    "delta": 93
  },
  {
    "action": "move",
    "joint": "elbow-1",
    "axis": "y",
    "delta": 180
  },
  {
    "action": "move",
    "joint": "fist-1",
    "axis": "x",
    "delta": -90
  },
  {
    "action": "move",
    "joint": "elbow1",
    "axis": "x",
    "delta": 93
  },
  {
    "action": "move",
    "joint": "elbow1",
    "axis": "y",
    "delta": 180
  },
  {
    "action": "move",
    "joint": "fist1",
    "axis": "x",
    "delta": -90
  }
];
export default {next(_snapshot,context){return actions[context.step-1]??null;}};
