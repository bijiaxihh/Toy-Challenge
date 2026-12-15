import{createMechanics}from'./mechanics.js';
import{createView}from'./view.js';
import{W,H}from'./geometry.js';
export default{id:'induction-tiger-orbix-conditional',canvas:[W,H],async create({canvas,seed=1}){
 const sim=await createMechanics(),view=createView(canvas,sim);let pointer=null;
 function submit(a){if(sim.motion)return{accepted:false};if(a.action==='look'){sim.actions++;view.look(a);sim.motion={type:'wait',elapsed:0,duration:.35};return{accepted:true};}return sim.submit(a,['tap','grasp'].includes(a.action)?view.hit(a.x,a.y,a.action==='grasp'):null);}
 function advance(dt){sim.advance(dt);view.advance(dt);}
 return{submit,advance,busy:()=>!!sim.motion,time:()=>sim.time,observe:()=>({feedback:{},text:null}),status:()=>({phase:sim.goal()?'success':'active',termination:sim.goal()?'success':null}),snapshot:()=>({...sim.snapshot(),pixels:view.pixels(),camera:view.orbit(),seed}),render:()=>view.render(),destroy:()=>{view.dispose();sim.destroy();},
  controls:{hint:'Light all twelve buttons. Click a visible button to tap; use Grasp to hold the ball. Move and Rotate manipulate the held ball. Look changes the camera. All actions count.',buttons:[{label:'Lift',action:{action:'move',dx:0,dy:0,dz:2}},{label:'Release',action:{action:'release'}},{label:'Wait',action:{action:'wait'}}]},
  gesture(e){if(e.type==='orbit'){const c=view.orbit();return{action:'look',yaw:c.yaw-e.dx*180,elev:Math.max(-89,Math.min(89,c.elev+e.dy*120)),distance:c.distance};}if(e.type==='zoom'){const c=view.orbit();return{action:'look',yaw:c.yaw,elev:c.elev,distance:Math.max(6,Math.min(30,c.distance*Math.exp(e.delta*.001)))};}if(e.type==='pick'){pointer={x:e.x,y:e.y};return[];}if(e.type==='release'&&pointer){const p=pointer;pointer=null;return{action:'tap',...p};}return null;}
 };
}};
