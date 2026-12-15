// One public Action per call. Original controls, no private writes, stepping or macros.
// Source-native wall capture and rolling through every alternating opening, followed by real inertial stopping.
const actions = [
  {
    "action": "load",
    "left": 60,
    "forward": 15,
    "duration": 5
  },
  {
    "action": "load",
    "left": 40,
    "forward": -15,
    "duration": 2
  },
  {
    "action": "load",
    "left": 40,
    "forward": 20,
    "duration": 2
  },
  {
    "action": "load",
    "left": 60,
    "forward": -15,
    "duration": 1.5
  },
  {
    "action": "load",
    "left": 40,
    "forward": 10,
    "duration": 2
  },
  {
    "action": "load",
    "left": 40,
    "forward": -20,
    "duration": 1.5
  },
  {
    "action": "load",
    "left": 60,
    "forward": 5,
    "duration": 1.5
  },
  {
    "action": "load",
    "left": 40,
    "forward": -5,
    "duration": 2
  },
  {
    "action": "wait",
    "duration": 5
  },
  {
    "action": "wait",
    "duration": 0.3
  },
  {
    "action": "load",
    "left": 50,
    "forward": 0,
    "duration": 0.3
  },
  {
    "action": "wait",
    "duration": 3
  },
  {
    "action": "load",
    "left": 45,
    "forward": -20,
    "duration": 3
  },
  {
    "action": "wait",
    "duration": 8
  },
  {
    "action": "wait",
    "duration": 3
  },
  {
    "action": "wait",
    "duration": 10
  },
  {
    "action": "wait",
    "duration": 40
  }
];
export function next(_snapshot, context) { return actions[context.step - 1] ?? null; }
