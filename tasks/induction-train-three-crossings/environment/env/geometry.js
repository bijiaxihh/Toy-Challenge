export const C=Object.freeze({dt:1/240,initialSpeed:3.6,maxSpeed:7.2,acceleration:4.8,braking:4.8,trafficSpeed:4.6,period:1.4,finish:16.4});
export const box=(id,size,x,y,z,color)=>({id,size,x,y,z,color});
export const TRAIN_PARTS=[
 box('engine-deck',[1.05,.18,.84],.02,.40,0,'#294f62'),
 box('boiler',[.69,.48,.66],.16,.73,0,'#368cb0'),
 box('cab',[.43,.70,.78],-.36,.84,0,'#368cb0'),
 box('roof',[.50,.10,.89],-.36,1.235,0,'#e8bb62'),
 box('chimney',[.18,.27,.18],.34,1.085,0,'#294f62'),
 box('front-bumper',[.14,.17,.84],.61,.36,0,'#da7760'),
 ...[-1.0,-1.88].flatMap((x,i)=>[
  box('wagon-'+i,[.69,.20,.82],x,.40,0,'#294f62'),
  box('wagon-load-'+i,[.63,.45,.73],x,.725,0,i?'#e9b957':'#cf6b56'),
  box('coupling-'+i,[.32,.10,.16],x+.49,.38,0,'#343e4c'),
 ]),
 ...[[-.32,.31],[-1.22,-.79],[-2.10,-1.67]].flat().flatMap((x,i)=>[-1,1].map(side=>box('wheel-'+i+'-'+side,[.30,.30,.10],x,.24,side*.45,'#303c49'))),
];
export const CAR_PARTS=[
 box('chassis',[.88,.18,1.68],0,.34,0,'#324d5d'),
 box('cab',[.80,.59,.70],0,.725,.39,'body'),
 box('roof',[.85,.09,.76],0,1.065,.39,'body'),
 box('cargo',[.79,.40,.72],0,.63,-.39,'load'),
 box('front-bumper',[.96,.14,.10],0,.34,.87,'#e6cd98'),
 box('rear-bumper',[.90,.13,.10],0,.34,-.85,'#e6cd98'),
 ...[-.56,.57].flatMap(z=>[-1,1].map(side=>box('wheel-'+z+'-'+side,[.10,.30,.32],side*.45,.24,z,'#303c49'))),
];
export const trainBounds=Object.freeze({rear:Math.min(...TRAIN_PARTS.map(p=>p.x-p.size[0]/2)),front:Math.max(...TRAIN_PARTS.map(p=>p.x+p.size[0]/2)),halfWidth:Math.max(...TRAIN_PARTS.map(p=>Math.abs(p.z)+p.size[2]/2))});
export function crossings(seed=1){
 const secondPhase=Math.abs(Math.trunc(seed)-1)%2===0?3.025:.725;
 return [
  {id:1,x:3.8,phase:.15,period:C.period,direction:1,color:'#daaa46'},
  {id:2,x:10.3,phase:secondPhase,period:3.2,pairDelay:.9,direction:-1,color:'#80a494'},
  {id:3,x:15.2,phase:2.85,period:C.period,direction:1,color:'#b78b9d'},
 ];
}
// Stream cycles extend in both directions. Materialize the current neighborhood
// only; each truck's ID and linear trajectory are fixed for its entire life.
export function trafficAt(t,seed=1){
 const traffic=[];
 for(const r of crossings(seed)){
  const current=Math.floor((t-r.phase)/r.period);
  for(let cycle=current-2;cycle<=current+2;cycle++){
   const members=r.pairDelay?[0,r.pairDelay]:[0];
   for(const [member,delay] of members.entries()){
    const center=r.phase+cycle*r.period+delay;
    traffic.push({id:`${r.id}:${cycle}:${member}`,road:r.id,x:r.x,z:r.direction*C.trafficSpeed*(t-center),direction:r.direction,color:r.color,center});
   }
  }
 }
 return traffic;
}

// Exact interval intersections for translated, axis-aligned shared solids.
// The train accelerates along x; each road vehicle travels linearly along z.
const position=(x,v,a,t)=>x+v*t+.5*a*t*t;
function timeToDistance(distance,v,a){
 if(distance<=0)return 0;
 if(Math.abs(a)<1e-12)return v>0?distance/v:Infinity;
 const root=Math.sqrt(Math.max(0,v*v+2*a*distance));
 return 2*distance/(v+root);
}
export function firstContact(x,v,a,t,duration,seed=1){
 let first=null;
 const end=position(x,v,a,duration);
 for(const car of trafficAt(t,seed)){
  if(Math.abs(car.z)>2+C.trafficSpeed*duration)continue;
  for(const cp of CAR_PARTS){
   const cx=car.x+car.direction*cp.x,cz=car.z+car.direction*cp.z,sv=car.direction*C.trafficSpeed;
   for(const tp of TRAIN_PARTS){
    if(Math.abs(cp.y-tp.y)>(cp.size[1]+tp.size[1])/2)continue;
    const halfZ=(cp.size[2]+tp.size[2])/2;
    const z0=(tp.z-halfZ-cz)/sv,z1=(tp.z+halfZ-cz)/sv;
    let enter=Math.max(0,Math.min(z0,z1)),leave=Math.min(duration,Math.max(z0,z1));
    if(enter>leave+1e-12)continue;
    const halfX=(cp.size[0]+tp.size[0])/2,lo=cx-tp.x-halfX,hi=cx-tp.x+halfX;
    if(x>hi+1e-12||end<lo-1e-12)continue;
    if(x<lo)enter=Math.max(enter,timeToDistance(lo-x,v,a));
    if(end>hi)leave=Math.min(leave,timeToDistance(hi-x,v,a));
    if(enter<=leave+1e-12&&enter<=duration+1e-12&&(!first||enter<first.after))first={after:Math.max(0,enter),road:car.road,vehicle:car.id,trainPart:tp.id,carPart:cp.id};
   }
  }
 }
 return first;
}
