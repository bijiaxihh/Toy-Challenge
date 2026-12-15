import {createSimulation} from './simulation.js';
import {createView} from './view.js';
export default {
 id:'temporal-timing-train-three-crossings',canvas:[1120,800],
 create({canvas,seed=1}){const sim=createSimulation(seed),view=createView(canvas);view.render(sim.snapshot());
  return {submit:a=>sim.submit(a),advance:dt=>sim.advance(dt),busy:()=>sim.busy(),time:()=>sim.time(),status:()=>sim.status(),observe:()=>sim.observe(),snapshot:()=>sim.snapshot(),render:()=>view.render(sim.snapshot()),destroy(){sim.destroy();view.destroy();},controls:{hint:'Use power, brake, and coast to get the entire train through all three crossings. Motors keep their mode while you wait. Each action advances 0.25 seconds; thinking pauses time.',buttons:[{label:'Power',action:{action:'accelerate'}},{label:'Brake',action:{action:'brake'}},{label:'Coast',action:{action:'coast'}},{label:'Wait · 0.25 s',action:{action:'wait'}}]}};
 }
};
