import {createMechanism} from './mechanism.js';
import {createView} from './view.js';
export default {id:'induction-turingtumble-coupled-reset',canvas:[1200,920],create({canvas,seed=1}){
 const sim=createMechanism(seed),view=createView(canvas,sim);view.render();
 function submit(a){if(['pick','turn'].includes(a.action)){const part=view.hit(a.x,a.y);if(!part)return{accepted:false,error:'No exposed part at that point.'};return sim.submit({...a,part});}
  if(a.action==='place'||a.action==='probe'){const p=view.boardPoint(a.x,a.y);if(!p)return{accepted:false,error:'Outside the board.'};if(a.action==='place'){const c=Math.round(p.column),r=Math.round(p.row);if(Math.hypot(c-p.column,r-p.row)>.32)return{accepted:false,error:'Aim at the peg.'};return sim.submit({...a,column:c,row:r});}return sim.submit({...a,...p});}
  return sim.submit(a);
 }
 return {submit,advance:dt=>sim.advance(dt),busy:()=>false,time:()=>sim.s.time,status:()=>sim.status(),observe:()=>({feedback:{},text:null}),render:()=>view.render(),snapshot:()=>{view.render();return {...sim.snapshot(),pixels:Object.fromEntries(sim.s.parts.map(p=>[p.id,view.pixel(p.c,p.r,.8+p.stack*.2)]))};},destroy:()=>view.destroy(),
 controls:{hint:'Click a part to lift it; click a peg to put it down. Right-drag to look around. Use the action panel to turn parts or drop a trial ball.',buttons:[{label:'Blue lever',action:{action:'start',color:'blue'}},{label:'Red lever',action:{action:'start',color:'red'}},{label:'Reload balls',action:{action:'refill'}},{label:'Left side',action:{action:'look',yaw:-55}},{label:'Right side',action:{action:'look',yaw:55}},{label:'Wait',action:{action:'wait'}}]},
 gesture(a){if(a.type==='pick')return{action:sim.s.held?'place':'pick',x:a.x,y:a.y};if(a.type==='orbit')return{action:'look',yaw:-a.dx*160,pitch:a.dy*80};if(a.type==='zoom')return{action:'look',zoom:-a.delta*.001};return null;}
 };
}};
