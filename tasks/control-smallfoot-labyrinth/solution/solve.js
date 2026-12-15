const actions=[
  {
    "action": "turn",
    "side": -0.5,
    "front": 0,
    "duration": 0.76
  },
  {
    "action": "turn",
    "side": 0.5,
    "front": 0,
    "duration": 0.7
  },
  {
    "action": "turn",
    "side": 0,
    "front": 0.5,
    "duration": 0.8
  },
  {
    "action": "turn",
    "side": 0,
    "front": -0.5,
    "duration": 0.7
  },
  {
    "action": "turn",
    "side": -0.5,
    "front": 0,
    "duration": 0.75
  },
  {
    "action": "turn",
    "side": 0.5,
    "front": 0,
    "duration": 0.6
  },
  {
    "action": "turn",
    "side": -0.65,
    "front": 0.8,
    "duration": 0.8
  },
  {
    "action": "turn",
    "side": 0.65,
    "front": -0.8,
    "duration": 0.7
  },
  {
    "action": "turn",
    "side": -0.8,
    "front": 0.9,
    "duration": 0.65
  },
  {
    "action": "turn",
    "side": 0.7,
    "front": -0.8,
    "duration": 0.6
  },
  {
    "action": "turn",
    "side": -0.5,
    "front": -0.5,
    "duration": 0.6
  },
  {
    "action": "turn",
    "side": 0.5,
    "front": 0.5,
    "duration": 0.55
  },
  {
    "action": "turn",
    "side": -0.8,
    "front": 0,
    "duration": 1.2
  },
  {
    "action": "turn",
    "side": -0.8,
    "front": -1.5,
    "duration": 0.85
  },
  {
    "action": "turn",
    "side": -0.4,
    "front": -0.3,
    "duration": 0.5
  },
  {
    "action": "turn",
    "side": 0,
    "front": -0.8,
    "duration": 0.65
  },
  {
    "action": "turn",
    "side": -0.5,
    "front": -0.6,
    "duration": 0.65
  },
  {
    "action": "turn",
    "side": -0.5,
    "front": 0.6,
    "duration": 0.55
  },
  {
    "action": "turn",
    "side": -0.5,
    "front": 0.5,
    "duration": 3
  }
];
export default {next(s,c){return actions[c.step-1]??null;}};
