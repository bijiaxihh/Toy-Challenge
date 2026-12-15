// Native profile sweeps along the peg axis. Adjacent same-plane teeth retain
// the ideal mesh contact used by mechanism.js; all other surfaces are tested.
import * as T from './vendor/three.module.js';
import {getVertexSets} from './profiles.js';
const P=68,STACK=14/68,TOOTH=8/68;
const circle=(x,y,r,n=32)=>Array.from({length:n},(_,i)=>({x:x+r*Math.cos(i*2*Math.PI/n),y:y+r*Math.sin(i*2*Math.PI/n)}));
function triangles(outer,holes=[]){const o=outer.map(p=>new T.Vector2(p.x,p.y)),h=holes.map(h=>h.map(p=>new T.Vector2(p.x,p.y)));return T.ShapeUtils.triangulateShape(o,h).map(ids=>ids.map(i=>[...o,...h.flat()][i]));}
const gearOuter=Array.from({length:64},(_,i)=>{const a=i*Math.PI/32,r=[.44,.44,.54,.54,.54,.54,.44,.44][i%8];return{x:r*Math.cos(a),y:r*Math.sin(a)};});
const gearHoles=[circle(0,0,.115),...Array.from({length:4},(_,k)=>{const a=Math.PI/4+k*Math.PI/2;return circle(Math.cos(a)*.285,Math.sin(a)*.285,.115);})];
const gearTris=triangles(gearOuter,gearHoles);
function shapeParts(p){
 const out=[],depth=p.stack*STACK;
 const add=(poly,z0,z1,feature='body')=>out.push({poly,z0,z1,feature});
 if(p.type==='Washer'){for(const tri of triangles(circle(0,0,.17),[circle(0,0,.07)]))add(tri,.04,.04+STACK/3);return out;}
 if(p.type==='Crossover')add([[-36,-36],[-47,-3],[-32,37],[31,37],[48,-3],[36,-36]].map(([x,y])=>({x:x/P,y:y/P})),.07,.14);
 if(p.type!=='Gear')for(const poly of getVertexSets(p.type)??[])add(poly.map(q=>({x:q.x/P*(p.type==='Ramp'&&p.dir<0?-1:1),y:q.y/P})),.15+depth,.45+depth);
 if(p.type==='Gear'||p.type==='Gearbit')for(const tri of gearTris)add(tri,.65+depth,.65+depth+TOOTH,'teeth');
 add(circle(0,0,.095),.68+depth-(p.type==='Gear'||p.type==='Gearbit'?.2:.15),.68+depth+(p.type==='Gear'||p.type==='Gearbit'?.2:.15));
 return out;
}
function worldParts(p,c=p.c,r=p.r){const theta=p.type==='Gear'&&(c+r)%2===0?-p.angle:p.angle,co=Math.cos(theta),si=Math.sin(theta);return shapeParts(p).map(s=>({...s,poly:s.poly.map(q=>({x:c+q.x*co-q.y*si,y:r+q.x*si+q.y*co}))}));}
function overlaps(a,b){
 for(const poly of [a,b])for(let i=0;i<poly.length;i++){
  const p=poly[i],q=poly[(i+1)%poly.length],ax=q.y-p.y,ay=p.x-q.x;
  let alo=Infinity,ahi=-Infinity,blo=Infinity,bhi=-Infinity;
  for(const v of a){const d=v.x*ax+v.y*ay;alo=Math.min(alo,d);ahi=Math.max(ahi,d);}
  for(const v of b){const d=v.x*ax+v.y*ay;blo=Math.min(blo,d);bhi=Math.max(bhi,d);}
  if(Math.min(ahi,bhi)-Math.max(alo,blo)<=1e-9)return false;
 }
 return true;
}
export function insertionBlockers(parts,moving,c=moving.c,r=moving.r){
 const m=worldParts(moving,c,r),blocks=[];
 for(const fixed of parts){if(!fixed.placed||fixed.id===moving.id||fixed.type==='Washer'&&fixed.c===c&&fixed.r===r)continue;if(Math.abs(fixed.c-c)>2||Math.abs(fixed.r-r)>2)continue;
  const f=worldParts(fixed);let hit=null;
  for(const a of m){for(const b of f){if(a.z0>=b.z1-1e-9)continue; if(a.feature==='teeth'&&b.feature==='teeth'&&Math.abs(Math.hypot(c-fixed.c,r-fixed.r)-1)<1e-9&&Math.abs(moving.stack-fixed.stack)*STACK<TOOTH)continue;if(overlaps(a.poly,b.poly)){hit={movingBand:[a.z0,a.z1],fixedBand:[b.z0,b.z1]};break;}}if(hit)break;}
  if(hit)blocks.push({part:fixed.id,...hit});
 }
 return blocks;
}
