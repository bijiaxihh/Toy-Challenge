import {createSimulation} from './simulation.js';
import header from './header.json' with {type:'json'};
export async function createMechanics(){
 const sim=createSimulation(),meta=await(await fetch(new URL('./start-state.json',import.meta.url))).json(),bytes=new Uint8Array(await(await fetch(new URL('./start-state.bin',import.meta.url))).arrayBuffer());
 sim.restore({...meta,bytes});sim.addHeader(header.triangles);sim.addSupplies();sim.step(.25);
 const s={actions:0,time:0,phase:'active',firstOutput:false,quiet:0,owned:new Set([51,52,53,54,55,56]),roles:new Map(sim.balls.map(b=>[b.id,b.id>=51?'stock':'board'])),passed:new Set(),outputs:new Set(),previous:new Map(),last:null};
 const result=(accepted,error=null)=>({accepted,error});
 const trayRegion=p=>Math.abs(p.x-6)<1.1&&Math.abs((p.y-5.255-(p.z-3.145))*Math.SQRT1_2)<3.6&&(p.y-5.255+p.z-3.145)*Math.SQRT1_2>0;
 function submit(a,id=null){s.actions++;s.last=a;if(s.phase!=='active')return result(false,'The turn is finished.');
  if(a.action==='wait')return result(true);if(a.action==='pass'){s.phase='failed';return result(true);}
  if(a.action==='pick'){if(sim.motion||sim.held!==null)return result(false,'A marble is already held.');const b=sim.balls.find(b=>b.id===id);if(!b)return result(false,'Pick a visible marble.');const role=s.roles.get(id);if(!(['stock','pending','returned'].includes(role)||s.outputs.has(id)))return result(false,'Only your marbles and marbles in the bottom collector may be picked.');if(s.outputs.has(id)&&!sim.output().some(o=>o.id===id)&&role!=='returned')return result(false,'Wait for the marble to reach the collector.');return result(sim.grasp(id));}
  if(a.action==='move'){if(sim.held===null||sim.motion)return result(false,'Pick a marble before moving.');const b=sim.balls.find(b=>b.id===sim.held),p=b.body.translation();for(let i=1;i<=100;i++){const u=i/100,q={x:p.x+(a.dx??0)*u,y:p.y+(a.dy??0)*u,z:p.z+(a.dz??0)*u};if(Math.abs(q.x)<4.5&&q.y>-6.6&&q.y<6.95&&q.z<1.4)return result(false,'Use the top openings; do not place or move marbles among the gates.');}return result(sim.move(a));}
  if(a.action==='release'){if(sim.held===null||sim.motion)return result(false,'No stationary grip to release.');const b=sim.balls.find(b=>b.id===sim.held),p=b.body.translation(),id=b.id;if(trayRegion(p)){if(s.outputs.has(id))s.roles.set(id,'returned');return result(sim.releaseHeld());}if(s.firstOutput)return result(false,'The first output ended dropping; return the output to your tray.');if(s.roles.get(id)==='stock'||s.roles.get(id)==='pending'){if(!(p.y>=6.95&&p.y<=8.3&&p.z>=.32&&p.z<=8&&Math.abs(p.x)<3.4))return result(false,'Release your marble through a top opening or return it to your tray.');s.roles.set(id,'pending');if(s.passed.has(id)&&p.z<.92){s.roles.set(id,'board');s.owned.delete(id);}return result(sim.releaseHeld());}return result(false,'Only hand marbles may be dropped.');}
  return result(false,'Unknown action.');
 }
 function update(dt){const snap=sim.snapshot();for(const b of snap.balls){const before=s.previous.get(b.id);if(before&&before.z>.92&&b.p.z<=.92&&b.p.y>6.95&&b.p.y<8.3&&header.holes.some((_,i)=>Math.hypot(b.p.x-(i-2.5)*1.1,b.p.y-7.6)<.465)){s.passed.add(b.id);if(s.roles.get(b.id)==='pending'&&sim.held!==b.id){s.roles.set(b.id,'board');s.owned.delete(b.id);}}s.previous.set(b.id,{...b.p});}
  for(const o of sim.output()){s.firstOutput=true;s.outputs.add(o.id);s.owned.add(o.id);s.roles.set(o.id,'output');}
  const moving=snap.balls.some(b=>sim.held!==b.id&&Math.hypot(b.v.x,b.v.y,b.v.z)>.08)||snap.gates.some(g=>Math.abs(g.w.z)>.04);s.quiet=moving?0:s.quiet+dt;
  if(s.phase!=='active'||s.quiet<.25||sim.held!==null||sim.motion)return;
  const hand=sim.balls.filter(b=>s.owned.has(b.id)),allHome=hand.every(b=>sim.inTray(b));
  if(s.firstOutput&&allHome&&s.outputs.size>0){const colors=hand.map(b=>b.color);s.phase=colors.length>=5&&colors.every(c=>c===colors[0])?'success':'failed';}
  if(!s.firstOutput&&s.owned.size===0)s.phase='failed';
 }
 function advance(dt){const n=Math.ceil(dt/.005),h=dt/n;for(let i=0;i<n;i++){sim.step(h);s.time+=h;update(h);}}
 function snapshot(){return{...sim.snapshot(),actions:s.actions,time:s.time,phase:s.phase,firstOutput:s.firstOutput,quiet:s.quiet,owned:[...s.owned],outputs:[...s.outputs],roles:Object.fromEntries(s.roles),passed:[...s.passed]};}
 return{sim,s,header,submit,advance,snapshot,destroy:()=>sim.destroy()};
}
