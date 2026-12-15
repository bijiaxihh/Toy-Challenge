// Public reference, nine ordinary Actions from reset.
const actions = [
  {
    "action": "button",
    "color": "red",
    "depth": 4,
    "duration": 0.05
  },
  {
    "action": "button",
    "color": "green",
    "depth": 4,
    "duration": 0.05
  },
  {
    "action": "wait",
    "duration": 0.64
  },
  {
    "action": "button",
    "color": "green",
    "depth": 0,
    "duration": 0.015
  },
  {
    "action": "wait",
    "duration": 0.7
  },
  {
    "action": "button",
    "color": "green",
    "depth": 4,
    "duration": 0.009
  },
  {
    "action": "wait",
    "duration": 2
  },
  {
    "action": "button",
    "color": "brown",
    "depth": 4,
    "duration": 0.008
  },
  {
    "action": "wait",
    "duration": 1
  }
];
export default {next(_snapshot,context){return actions[context.step-1]??null;}};
