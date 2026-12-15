// Proposed public reference, one ordinary Action per call, at most 17 Actions. First use the new barrel to push the old crate outward: request8.5mm after the observed6.5mm request moved the crate only4.20mm. No private old-cargo edits.
// Reads snapshot geometry only; performs no private writes or hidden stepping.
const rad = Math.PI / 180;
function mul(a, b) {
  const [x,y,z,w]=a,[X,Y,Z,W]=b;
  return [w*X+x*W+y*Z-z*Y,w*Y-x*Z+y*W+z*X,
    w*Z+x*Y-y*X+z*W,w*W-x*X-y*Y-z*Z];
}
const inverse=q=>[-q[0],-q[1],-q[2],q[3]];
const xrot=d=>[Math.sin(d*rad/2),0,0,Math.cos(d*rad/2)];
const zrot=d=>[0,0,Math.sin(d*rad/2),Math.cos(d*rad/2)];
const rotate=(q,v)=>mul(mul(q,[...v,0]),inverse(q)).slice(0,3);
function euler(q) {
  const [x,y,z,w]=q;
  const m11=1-2*(y*y+z*z),m13=2*(x*z+y*w),m21=2*(x*y+z*w);
  const m22=1-2*(x*x+z*z),m23=2*(y*z-x*w),m31=2*(x*z-y*w),m33=1-2*(x*x+y*y);
  return {pitch:Math.asin(-Math.max(-1,Math.min(1,m23)))/rad,
    yaw:(Math.abs(m23)<.9999999?Math.atan2(m13,m33):Math.atan2(-m31,m11))/rad,
    roll:(Math.abs(m23)<.9999999?Math.atan2(m21,m22):0)/rad};
}
function target(snapshot, base) {
  const o=snapshot.objects[base];
  const offset=rotate(o.quaternion,base==='upper-yardarm'?[-18,0,-2.25]:[0,16,0]);
  return {position:o.position.map((p,i)=>p+offset[i]),
    quaternion:base==='upper-yardarm'?mul(o.quaternion,xrot(-90)):o.quaternion};
}
const pick=(snapshot,name,hand)=>({action:'pick',
  x:snapshot.objects[name].pixel.x/960,y:snapshot.objects[name].pixel.y/720,hand});
function approach(snapshot) {
  const bar=snapshot.objects['upper-yardarm'],crate=snapshot.objects['old-top-crate'];
  const local=rotate(inverse(bar.quaternion),crate.position.map((p,i)=>p-bar.position[i]));
  const offset=rotate(bar.quaternion,[local[0]-17.5,0,-2.25]);
  return {position:bar.position.map((p,i)=>p+offset[i]),quaternion:mul(bar.quaternion,xrot(-90))};
}
function moveTo(snapshot,name,goal,lower=false) {
  const o=snapshot.objects[name];
  return {action:'move',right:goal.position[0]-o.position[0],away:o.position[2]-goal.position[2],
    ...(lower?{lift:goal.position[1]+.08-o.position[1]}:euler(mul(goal.quaternion,inverse(o.quaternion)))),duration:2,hand:'right'};
}
export default {next(snapshot,context) {
  if(context.attempt>1)return null;
  const step=context.step;
  if(step===1)return pick(snapshot,'upper-yardarm','left');
  if(step===2)return pick(snapshot,'new-barrel','right');
  if(step===3||step===7)return {action:'move',lift:400-snapshot.objects['new-barrel'].position[1],duration:3,hand:'right'};
  if(step===4||step===5)return moveTo(snapshot,'new-barrel',approach(snapshot),step===5);
  if(step===6){const d=rotate(snapshot.objects['upper-yardarm'].quaternion,[8.5,0,0]);return {action:'move',right:d[0],lift:d[1],away:-d[2],duration:2,hand:'right'};}
  if(step===8||step===9)return moveTo(snapshot,'new-barrel',target(snapshot,'upper-yardarm'),step===9);
  if(step===10||step===15)return {action:'release',hand:'right'};
  if(step===11)return pick(snapshot,'new-flacon','right');
  if(step===12)return {action:'move',lift:400-snapshot.objects['new-flacon'].position[1],duration:3,hand:'right'};
  if(step===13||step===14)return moveTo(snapshot,'new-flacon',target(snapshot,'new-barrel'),step===14);
  if(step===16)return {action:'release',hand:'left'};
  if(step===17)return {action:'wait',duration:3};
  return null;
}};
