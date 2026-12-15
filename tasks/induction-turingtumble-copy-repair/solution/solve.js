const actions = [
  {
    "action": "probe",
    "color": "blue",
    "x": 0.3469873903664109,
    "y": 0.41607106745095956
  },
  {
    "action": "probe",
    "color": "red",
    "x": 0.6006600378070929,
    "y": 0.35524350145056477
  },
  {
    "action": "look",
    "yaw": -61
  },
  {
    "action": "look",
    "pitch": 18
  },
  {
    "action": "pick",
    "x": 0.6109343006565195,
    "y": 0.406387656815631
  },
  {
    "action": "wait"
  },
  {
    "action": "wait"
  },
  {
    "action": "wait"
  },
  {
    "action": "place",
    "x": 0.5880543486965608,
    "y": 0.3985543902427332
  },
  {
    "action": "pick",
    "x": 0.44777651946714764,
    "y": 0.6076632429836017
  },
  {
    "action": "park",
    "x": 0.316124713380941,
    "y": 0.5121965803904651
  },
  {
    "action": "pick",
    "x": 0.44777651946714764,
    "y": 0.6681588212014797
  },
  {
    "action": "park",
    "x": 0.316124713380941,
    "y": 0.7541788932619771
  },
  {
    "action": "pick",
    "x": 0.5021624465302716,
    "y": 0.6212321518847821
  },
  {
    "action": "place",
    "x": 0.42489656750718896,
    "y": 0.6603255546285819
  },
  {
    "action": "pick",
    "x": 0.33900466534089957,
    "y": 0.520029846963363
  },
  {
    "action": "place",
    "x": 0.42489656750718896,
    "y": 0.5998299764107039
  },
  {
    "action": "turn",
    "x": 0.44777651946714764,
    "y": 0.5471676647657238
  },
  {
    "action": "refill"
  },
  {
    "action": "start",
    "color": "blue"
  }
];

export default {next(state,context){return state.phase==='active'?actions[context.step-1]??null:null;}};
