import {createSimulation} from './simulation.js';
import {createView} from './view.js';
export default{
 id:'temporal-timing-color-basket-carousel',canvas:[1120,800],
 async create({canvas,seed=1}){const sim=await createSimulation(seed),view=createView(canvas);view.render(sim.snapshot());return{submit:a=>sim.submit(a),advance:dt=>sim.advance(dt),busy:()=>sim.busy(),time:()=>sim.time(),status:()=>sim.status(),observe:()=>sim.observe(),snapshot:()=>sim.snapshot(),render:()=>view.render(sim.snapshot()),destroy(){view.destroy();sim.destroy();},controls:{hint:'Bounce a ball from the same release point, or watch the moving tower. Each action advances 0.25 seconds.',buttons:[{label:'Bounce ball',action:{action:'bounce'}},{label:'Rebounce ball 1',action:{action:'bounce',ball:1}},{label:'Rebounce ball 2',action:{action:'bounce',ball:2}},{label:'Rebounce ball 3',action:{action:'bounce',ball:3}},{label:'Wait · 0.25 s',action:{action:'wait'}}]}};}
};
