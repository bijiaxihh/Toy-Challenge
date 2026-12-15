import {createMechanics} from './mechanics.js';
import {createView,W,H} from './view.js';
export default{id:'induction-esr-think-a-dot',canvas:[W,H],create({canvas,seed=1}){
 const sim=createMechanics(seed),view=createView(canvas,sim);let pointer=null;
 function submit(a){
  if(a.action==='wait')return{accepted:true};
  if(a.action==='tilt')return sim.startTilt(a.degrees);
  if(a.action==='drag'){
   if(!view.hitMarble(a.from_x,a.from_y))return{accepted:false,error:'Start on the visible marble.'};
   const p=view.releasePoint(a.to_x,a.to_y);if(!p)return{accepted:false,error:'Release over the toy or tabletop.'};return sim.startDrag(p);
  }return{accepted:false,error:'Unknown action.'};
 }
 return{submit,advance:dt=>sim.advance(dt),busy:()=>sim.busy(),time:()=>sim.s.time,observe:()=>({feedback:{},text:null}),status:()=>({phase:sim.s.phase,termination:sim.s.phase==='success'?'success':null}),snapshot:()=>({...sim.snapshot(),pixels:view.pixels()}),render:()=>view.render(),destroy:()=>view.dispose(),
  controls:{hint:'Drag the marble to a top opening and release. Match the eight colours on the study card. Wait while the marble travels. The case can be tilted and stood upright.',buttons:[{label:'Tilt left',action:{action:'tilt',degrees:90}},{label:'Stand upright',action:{action:'tilt',degrees:0}},{label:'Tilt right',action:{action:'tilt',degrees:-90}},{label:'Wait',action:{action:'wait'}}]},
  gesture(e){if(e.type==='pick'){pointer=view.hitMarble(e.x,e.y)?{from:{x:e.x,y:e.y},last:{x:e.x,y:e.y}}:null;return pointer?[]:null;}if(e.type==='drag'&&pointer){pointer.last={x:e.x,y:e.y};return null;}if(e.type==='release'&&pointer){const p=pointer;pointer=null;return{action:'drag',from_x:p.from.x,from_y:p.from.y,to_x:p.last.x,to_y:p.last.y};}return null;}
 };
}};
