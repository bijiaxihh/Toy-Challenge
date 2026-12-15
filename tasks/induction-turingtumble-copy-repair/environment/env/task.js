import {createCopyMachine} from './copy-machine.js';
import {createView} from './view.js';
const pointActions=new Set(['pick','place','park','turn','probe']);
export default {id:'induction-turingtumble-copy-repair',canvas:[1200,920],create({canvas,seed=1}){
 const sim=createCopyMachine(seed),view=createView(canvas,sim);view.render();
 function submit(a){
  if(pointActions.has(a.action)&&(!Number.isFinite(a.x)||!Number.isFinite(a.y)||a.x<0||a.x>1||a.y<0||a.y>1))return{accepted:false,error:'Choose an image point.'};
  if(['pick','turn'].includes(a.action)){const part=view.hit(a.x,a.y);if(!part)return{accepted:false,error:'No exposed part at that point.'};return sim.submit({...a,part});}
  if(['place','probe','park'].includes(a.action)){
   const p=view.boardPoint(a.x,a.y);if(!p||!Number.isFinite(p.column)||!Number.isFinite(p.row))return{accepted:false,error:'Outside the working surface.'};
   if(a.action==='place'){const c=Math.round(p.column),r=Math.round(p.row);if(Math.hypot(c-p.column,r-p.row)>.32)return{accepted:false,error:'Aim at the peg.'};return sim.submit({...a,column:c,row:r});}
   if(a.action==='park'&&p.column>=-.5&&p.column<=10.5)return{accepted:false,error:'Choose a clear point beside the board.'};
   return sim.submit({...a,...p});
  }
  if(a.action==='look'&&['yaw','pitch','zoom'].some(k=>a[k]!==undefined&&!Number.isFinite(a[k])))return{accepted:false,error:'Use finite camera changes.'};
  return sim.submit(a);
 }
 return {submit,advance:dt=>sim.advance(dt),busy:()=>false,time:()=>sim.s.time,status:()=>sim.status(),observe:()=>({feedback:{},text:null}),render:()=>view.render(),snapshot:()=>{view.render();return sim.snapshot();},destroy:()=>view.destroy(),
 controls:{hint:'Inspect and repair the machine. Pick a visible part, insert it at a peg, or park it beside the board. Moving parts can also be turned while held.',buttons:[{label:'Blue lever',action:{action:'start',color:'blue'}},{label:'Red lever',action:{action:'start',color:'red'}},{label:'Reload balls',action:{action:'refill'}},{label:'Left side',action:{action:'look',yaw:-55}},{label:'Right side',action:{action:'look',yaw:55}},{label:'Wait',action:{action:'wait'}}]},
 gesture(a){if(a.type==='pick')return{action:sim.s.held?'place':'pick',x:a.x,y:a.y};if(a.type==='orbit')return{action:'look',yaw:-a.dx*160,pitch:a.dy*80};if(a.type==='zoom')return{action:'look',zoom:-a.delta*.001};return null;}
 };
}};
