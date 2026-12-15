// Public reference: one ordinary Action per decision, 20 total.
const actions = [
  {
    "action": "wait",
    "duration": 1
  },
  {
    "action": "button",
    "depth": 4,
    "duration": 0.005
  },
  {
    "action": "button",
    "depth": 0,
    "duration": 0.02
  },
  {
    "action": "wait",
    "duration": 0.5
  },
  {
    "action": "button",
    "depth": 4,
    "duration": 0.005
  },
  {
    "action": "button",
    "depth": 0,
    "duration": 0.02
  },
  {
    "action": "wait",
    "duration": 0.5
  },
  {
    "action": "button",
    "depth": 4,
    "duration": 0.005
  },
  {
    "action": "button",
    "depth": 0,
    "duration": 0.02
  },
  {
    "action": "wait",
    "duration": 0.5
  },
  {
    "action": "button",
    "depth": 4,
    "duration": 0.005
  },
  {
    "action": "button",
    "depth": 0,
    "duration": 0.02
  },
  {
    "action": "wait",
    "duration": 2.5
  },
  {
    "action": "wheels",
    "angle": 180,
    "duration": 2
  },
  {
    "action": "wheels",
    "angle": 250,
    "duration": 1
  },
  {
    "action": "wait",
    "duration": 0.7
  },
  {
    "action": "wheels",
    "angle": 210,
    "duration": 0.8
  },
  {
    "action": "wheels",
    "angle": 370,
    "duration": 2.5
  },
  {
    "action": "wait",
    "duration": 2
  },
  {
    "action": "yoshi",
    "angle": -90,
    "duration": 1
  }
];
export default {next(_snapshot,context){return actions[context.step-1]??null;}};
