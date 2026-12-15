import{Mechanics}from'./mechanics.js';
import{createView,W,H}from'./view.js';
export default{id:'induction-tomy-columbus-egg',canvas:[W,H],create({canvas,seed=1}){
 const sim=new Mechanics(),view=createView(canvas,sim);let motion=null,actions=0,pointer=null;
 function submit(a){
  if(motion)return{accepted:false,error:'A gesture is still in progress.'};actions++;
  if(a.action==='look'){view.look(a);return{accepted:true};}
  if(a.action==='wait'){motion={type:'settle',elapsed:0,duration:.25};return{accepted:true};}
  if(a.action==='grasp'){
   const h=view.hit(a.x,a.y);if(!h||h.part==='slider')return{accepted:false,error:'Pick the visible shell or base.'};
   return{accepted:sim.submit({type:'grasp',hand:a.hand,...h})};
  }
  if(a.action==='release')return{accepted:sim.submit({type:'release',hand:a.hand})};
  const type=a.action;
  if(!['twist','slide','pose'].includes(type))return{accepted:false,error:'Unknown gesture.'};
  const start=type==='pose'?{degrees:sim.s.pose*180/Math.PI,roll:sim.s.roll*180/Math.PI,yaw:sim.s.yaw*180/Math.PI,x:sim.s.x,z:sim.s.z,height:sim.s.height}:type==='slide'?{position:sim.s.slide}:{};
  const probe=type==='twist'?{type,degrees:0}:type==='pose'?{type,...start}:{type,position:sim.s.slide};
  if(!sim.submit(probe))return{accepted:false,error:'The current grips cannot make that gesture.'};
  const duration=type==='twist'?Math.max(.25,Math.abs(a.degrees)/180):type==='pose'?.7:.3;
  motion={type,target:{...a,type},start,elapsed:0,duration,settle:type==='pose'?2.4:0};return{accepted:true};
 }
 function advance(dt){
  for(let remaining=dt;remaining>1e-9;){const h=Math.min(remaining,1/120);remaining-=h;
   if(motion){const m=motion,old=m.elapsed;m.elapsed+=h;
    if(m.type!=='settle'){
     const u=Math.min(1,m.elapsed/m.duration),previous=Math.min(1,old/m.duration);
     if(u>previous){
      if(m.type==='twist')sim.submit({type:'twist',degrees:m.target.degrees*(u-previous)});
      else{const a={type:m.type};for(const k of Object.keys(m.start))if(k in m.target)a[k]=m.start[k]+(m.target[k]-m.start[k])*u;if(!sim.submit(a))motion=null;}
     }
    }
    if(m.elapsed>=m.duration+(m.settle||0))motion=null;
   }
   sim.advance(h);
  }
 }
 return{submit,advance,busy:()=>!!motion,time:()=>sim.s.time,observe:()=>({feedback:{},text:null}),
  status:()=>({phase:sim.goal()?'success':'active',termination:sim.goal()?'success':null}),
  snapshot:()=>({...sim.snapshot(),actions,pixels:view.pixels(),motion:motion?{...motion}:null,seed}),render:()=>view.render(),destroy:()=>view.dispose(),
  controls:{hint:'Align all five red portions, then stand the egg unsupported on its rounded base. Click the shell or base to grasp. Release explicitly to change grip. Slider positions are +1.8, 0 and −1.8 mm.',buttons:[{label:'Release left',action:{action:'release',hand:'L'}},{label:'Release right',action:{action:'release',hand:'R'}},{label:'Slider up',action:{action:'slide',position:1.8}},{label:'Slider middle',action:{action:'slide',position:0}},{label:'Slider down',action:{action:'slide',position:-1.8}},{label:'Wait',action:{action:'wait'}}]},
  gesture(e){if(e.type==='pick'){pointer={x:e.x,y:e.y};return [];}if(e.type==='release'&&pointer){const p=pointer;pointer=null;return{action:'grasp',hand:sim.s.hands.L?'R':'L',...p};}return null;}
 };
}};
