// Seventeen ordinary actions. Button IDs are private construction notation;
// every issued tap/grasp uses ordinary visible image coordinates.
const plan=[
  [
    "grasp",
    2
  ],
  {
    "action": "move",
    "dz": 8
  },
  {
    "action": "look",
    "yaw": -47.44329634363403,
    "elev": 25.240859416516635
  },
  [
    "tap",
    7
  ],
  {
    "action": "look",
    "yaw": 167.62931705473238,
    "elev": 28.49121705347411
  },
  [
    "tap",
    2
  ],
  {
    "action": "look",
    "yaw": 180,
    "elev": -88.02888140893818
  },
  [
    "tap",
    11
  ],
  [
    "tap",
    4
  ],
  {
    "action": "look",
    "yaw": -47.44329634363403,
    "elev": 25.240859416516635
  },
  [
    "tap",
    7
  ],
  {
    "action": "look",
    "yaw": 132.55670365636593,
    "elev": -25.24085941651664
  },
  [
    "tap",
    4
  ],
  [
    "tap",
    2
  ],
  [
    "tap",
    2
  ],
  {
    "action": "look",
    "yaw": -12.370682945267614,
    "elev": -28.491217053474095
  },
  [
    "tap",
    9
  ]
];
export function oracleAction(s){const a=plan[s.actions];if(!a)return null;if(!Array.isArray(a))return a;const p=s.pixels[a[1]];if(!p)throw Error('Reference surface is not visible');return{action:a[0],...p};}
export default{next:oracleAction};
