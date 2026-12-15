import {createSimulation} from './simulation.js';
import {createView} from './view.js';
export default {
  id:'temporal-timing-rotating-frog-feeder',canvas:[1120,800],
  async create({canvas,seed=1}) {
    const sim=await createSimulation(seed),view=createView(canvas);view.render(sim.snapshot());
    return {submit:a=>sim.submit(a),advance:dt=>sim.advance(dt),busy:()=>sim.busy(),time:()=>sim.time(),
      status:()=>sim.status(),observe:()=>sim.observe(),snapshot:()=>sim.snapshot(),render:()=>view.render(sim.snapshot()),
      destroy(){view.destroy();sim.destroy();},
      controls:{hint:'Feed all four colored flies using their own flipping arms. Watch how the turning head opens, closes and moves during flight.',
        buttons:[...['blue','red','yellow','green'].flatMap(arm=>[{label:'Flip '+arm,action:{action:'launch',arm}},{label:'Retrieve '+arm,action:{action:'retrieve',arm}}]),{label:'Wait · 0.25 s',action:{action:'wait'}}]}};
  },
};
