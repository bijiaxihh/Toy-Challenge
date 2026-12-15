import {vehicle,clone,status} from './model.mjs';
import {executeMove,validateMove} from './control.mjs';
import {createView} from './view.mjs';
export default {id:'control-core-optimus-unfold',canvas:[1000,720],create({canvas,seed=1}){
 let pose=vehicle(),selected='elbow-1',camera={azimuth:.55*180/Math.PI,elevation:.32*180/Math.PI,distance:220},time=0,last=null;
 const view=createView(canvas);
 const snapshot=()=>({seed,pose:clone(pose),camera:{...camera},selected,time,goal:status(pose),last});
 return {
  submit(a){
   if(a.action==='move'){
    const id=a.joint??selected;if(!validateMove(id,a.axis,a.delta))return{accepted:false,error:'invalid motion'};
    const r=executeMove(pose,id,a.axis,a.delta);pose=r.pose;selected=id;
    last={action:a,clear:r.clear,segments:r.segments.map(s=>({delta:s.delta,clear:s.clear,checked:s.checked,contact:s.contact,pose:s.pose}))};
   }else if(a.action==='look')camera={azimuth:a.azimuth,elevation:a.elevation,distance:a.distance??camera.distance};
   else if(a.action==='select'){const hit=view.pick(a.x,a.y,pose,camera);if(hit)selected=hit;}
   else if(a.action==='wait'){}
   else return{accepted:false,error:'unknown action'};
   return{accepted:true,error:null};
  },
  advance(dt){time+=dt;},busy:()=>false,time:()=>time,
  observe:()=>({feedback:{},text:null}),
  status(){const success=status(pose).success;return{phase:success?'success':'active',termination:success?'success':null};},
  snapshot,render(){view.render(pose,camera,selected);},destroy(){view.destroy();}
 };
}};
