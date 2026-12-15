import {createMechanics} from './mechanics.js';
import {createView,W,H} from './view.js';
export default{id:'induction-random-house-luminations',canvas:[W,H],create({canvas,seed=1}){
 const sim=createMechanics(seed),view=createView(canvas,sim);let pointer=null;
 const status=()=>{const success=sim.success()&&!sim.s.motion;return{phase:success?'success':'active',termination:success?'success':null};};
 function submit(a){if(sim.s.motion||view.busy())return{accepted:false,error:'Movement is still in progress.'};if(a.action==='grip')return view.hit(a.x,a.y)?sim.grip():{accepted:false,error:'Grip the body.'};if(a.action==='rotate')return sim.rotate(a.axis_x,a.axis_y,a.axis_z,a.degrees);if(a.action==='release')return sim.release(view.restHeight);if(a.action==='power')return sim.power();if(a.action==='look')return view.look(a.yaw,a.pitch);return{accepted:false,error:'Unknown action.'};}
 return{submit,advance:dt=>{sim.advance(dt);view.advance(dt);},busy:()=>!!sim.s.motion||view.busy(),time:()=>sim.s.time,observe:()=>({text:null,feedback:{}}),status,snapshot:()=>({...sim.snapshot(),seed,...status(),pixels:view.pixels(),visibility:view.visibility()}),render:()=>view.render(),destroy:()=>view.destroy(),
  controls:{hint:'Click body to grip. Drag to tilt; Shift-drag twists. Right-drag changes view. Lamps continue flashing during waits.',buttons:[{label:'Release',action:{action:'release'}},{label:'Power',action:{action:'power'}},{label:'Look higher',action:{action:'look',yaw:0,pitch:-20}},{label:'Look lower',action:{action:'look',yaw:0,pitch:20}}]},
  gesture(e){if(e.type==='orbit')return{action:'look',yaw:-180*e.dx,pitch:120*e.dy};if(e.type==='pick'){pointer=null;if(!sim.s.held)return{action:'grip',x:e.x,y:e.y};pointer={x:0,y:0,z:0};return[];}if(e.type==='drag'&&pointer){if(e.rotate)pointer.z+=e.dx;else{pointer.x+=e.dy;pointer.y+=e.dx;}return null;}if(e.type==='release'&&pointer){const p=pointer;pointer=null;const n=Math.hypot(p.x,p.y,p.z);return n>.001?{action:'rotate',axis_x:p.x/n,axis_y:p.y/n,axis_z:p.z/n,degrees:Math.min(180,n*180)}:null;}return null;}
 };
}};
