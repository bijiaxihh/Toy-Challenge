import {createPhysics} from './physics.mjs';
import {createRenderer} from './render.mjs';
const ID='temporal-timing-hasbro-hungry-hippos';
export default{id:ID,canvas:[960,720],async create({canvas}){
 const board=await(await fetch(new URL('./board.json',import.meta.url))).json();const p=createPhysics({board,ballFeeders:[1],opponent:true,autoOpponent:true}),draw=createRenderer(canvas,board);
 const prefix=[{action:'feed',feeder:1,position:.75}];
 for(const a of prefix){p.submit(a);p.advance(.25);}
 const origin=p.snapshot().time;let step=0;
 const count=s=>s.balls.filter(b=>b.caught&&b.collector==='green').length;
 const phase=s=>count(s)>=1?'success':s.balls.some(b=>b.caught&&b.collector!=='green')?'failed':'active';
 function render(){const s=p.snapshot();if(typeof controls!=='undefined')controls.sliders[0].value=s.q.target/.078;draw.render(s,{step,captured:count(s),phase:phase(s),goal:1,note:'Catch the last white marble before the pink hippo.'});}
 const controls={hint:'The green tail stays at its requested position. Release lets its spring return. All controls advance 0.25 s.',buttons:[{label:'Press fully',action:{action:'lever',position:1}},{label:'Half press',action:{action:'lever',position:.5}},{label:'Press 90%',action:{action:'lever',position:.9}},{label:'Release',action:{action:'lever',position:0}},{label:'Wait 0.25 s',action:{noop:true}}],sliders:[{label:'Green tail',min:0,max:1,step:.01,value:0,unit:'',action:'lever',field:'position'}]};
 for(const f of board.feeders)controls.buttons.push({label:`Feed ${f.id+1} press`,action:{action:'feed',feeder:f.id,position:1}},{label:`Feed ${f.id+1} release`,action:{action:'feed',feeder:f.id,position:0}});
 render();return{render,advance:dt=>{p.advance(dt);step++;},submit:a=>a.action==='opponent-lever'?{accepted:false,error:'The pink player controls that hippo.'}:p.submit(a),time:()=>p.snapshot().time-origin,busy:()=>false,
  status:()=>{const s=p.snapshot();return{phase:phase(s),termination:phase(s)==='success'?'Green collected the last marble.':phase(s)==='failed'?'Another hippo collected the last marble.':null,feedback:{collected:count(s)},text:'Catch the last white marble before the pink hippo.'};},
  observe:()=>{const s=p.snapshot();return{feedback:{collected:count(s),tail_position:Math.round(s.q.target/.078*100)/100},text:'Use the green tail. Marbles continue moving during the action.'};},
  snapshot:()=>({...p.snapshot(),time:p.snapshot().time-origin,absoluteTime:p.snapshot().time,prefix,phase:phase(p.snapshot())}),controls,gesture:()=>null,dispose:()=>draw.dispose?.()};
}};
