// Fixed public camera and pixel actions compiled from the ordinary interface.
const traces={
  "1": [
    {
      "action": "look",
      "vertical": 37,
      "zoom": -500
    },
    {
      "action": "front"
    },
    {
      "action": "press",
      "x": 0.18398711757190234,
      "y": 0.5484119795590234
    },
    {
      "action": "press",
      "x": 0.3652503313027116,
      "y": 0.43488552311548506
    },
    {
      "action": "press",
      "x": 0.5535995661755051,
      "y": 0.5352414778660783
    },
    {
      "action": "press",
      "x": 0.40537640299648997,
      "y": 0.5546888133159527
    },
    {
      "action": "press",
      "x": 0.5618978181742859,
      "y": 0.33009707083317186
    },
    {
      "action": "look",
      "vertical": 37,
      "zoom": -500
    },
    {
      "action": "front"
    },
    {
      "action": "press",
      "x": 0.561765527224763,
      "y": 0.33613566406011486
    },
    {
      "action": "press",
      "x": 0.5534446687159856,
      "y": 0.5428137776748476
    },
    {
      "action": "press",
      "x": 0.4056566017058899,
      "y": 0.5623903279456408
    },
    {
      "action": "press",
      "x": 0.6197239526400724,
      "y": 0.5198639853590966
    },
    {
      "action": "press",
      "x": 0.36491303779785716,
      "y": 0.42807551089296253
    },
    {
      "action": "press",
      "x": 0.18306474464323613,
      "y": 0.5408024449563094
    },
    {
      "action": "look",
      "vertical": 37,
      "zoom": -500
    },
    {
      "action": "look",
      "x": 0.6253726614594061,
      "y": 0.1475635125109538,
      "zoom": -350
    }
  ],
  "2": [
    {
      "action": "look",
      "vertical": 37,
      "zoom": -500
    },
    {
      "action": "front"
    },
    {
      "action": "press",
      "x": 0.18398711757190234,
      "y": 0.5484119795590234
    },
    {
      "action": "press",
      "x": 0.3652503313027116,
      "y": 0.43488552311548506
    },
    {
      "action": "press",
      "x": 0.5535995661755051,
      "y": 0.5352414778660783
    },
    {
      "action": "press",
      "x": 0.40537640299648997,
      "y": 0.5546888133159527
    },
    {
      "action": "press",
      "x": 0.5618978181742859,
      "y": 0.33009707083317186
    },
    {
      "action": "look",
      "vertical": 37,
      "zoom": -500
    },
    {
      "action": "front"
    },
    {
      "action": "press",
      "x": 0.561765527224763,
      "y": 0.33613566406011486
    },
    {
      "action": "press",
      "x": 0.5534446687159856,
      "y": 0.5428137776748476
    },
    {
      "action": "press",
      "x": 0.4056566017058899,
      "y": 0.5623903279456408
    },
    {
      "action": "press",
      "x": 0.6197239526400724,
      "y": 0.5198639853590966
    },
    {
      "action": "press",
      "x": 0.36491303779785716,
      "y": 0.42807551089296253
    },
    {
      "action": "press",
      "x": 0.18306474464323613,
      "y": 0.5408024449563094
    },
    {
      "action": "look",
      "vertical": 37,
      "zoom": -500
    },
    {
      "action": "look",
      "x": 0.6253726614594061,
      "y": 0.1475635125109538,
      "zoom": -350
    }
  ]
};
export default {next(snapshot,context){return traces[String((snapshot.seed??1)%2?1:2)][context.step-1]??null;}};
