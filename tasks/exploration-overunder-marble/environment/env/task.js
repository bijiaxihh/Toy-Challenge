import {createSimulation} from './simulation.js';
import {createView} from './view.js';
export default {id:'exploration-overunder-marble',canvas:[960,720],create({canvas,seed=1}){
 const sim=createSimulation(seed),view=createView(canvas);view.render(sim.snapshot());
 return {...sim,render:()=>view.render(sim.snapshot()),destroy(){sim.destroy();view.destroy()},controls:{hint:'Tilt the whole sphere; the ball rolls freely. Rotations finish before the next action. Look and wait advance at least 0.25 seconds.',buttons:[{label:'Level',action:{action:'tilt',pitch:0,yaw:0,roll:0}},{label:'Front down',action:{action:'tilt',pitch:2,yaw:0,roll:0}},{label:'Back down',action:{action:'tilt',pitch:-2,yaw:0,roll:0}},{label:'Left down',action:{action:'tilt',pitch:0,yaw:0,roll:2}},{label:'Right down',action:{action:'tilt',pitch:0,yaw:0,roll:-2}},{label:'Initial view',action:{action:'look',azimuth:0,elevation:-14}},{label:'Side view',action:{action:'look',azimuth:110,elevation:35}},{label:'Rear view',action:{action:'look',azimuth:150,elevation:18}},{label:'Wait',action:{action:'wait'}}]}};
}};
