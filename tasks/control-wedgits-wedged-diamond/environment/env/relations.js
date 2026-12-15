import {vec,axis,position,localOf,localPoint} from './engine.js';
import {UNIT,H,EDGE,profile} from './wedgit-geometry.js';
// Natural manufacturing/solver seam allowance, smaller than a native flat
// belt. This tests current finite surfaces; it does not trigger a lift/reset.
const SEAM=.6;
const normal=o=>axis(o,vec(0,0,1));
export function relationInspector(e,pieces){
 const {red,blue,yellow,green1,green2}=pieces,greens=[green1,green2],all=Object.values(pieces);
 function contacts(a,b){const out=[];for(let i=0;i<a.colliders.length;i++)for(let j=0;j<b.colliders.length;j++){
  const c=a.colliders[i].contactCollider(b.colliders[j],e.physical(SEAM));if(!c||c.distance<e.physical(-.2))continue;
  const pa=vec().copy(c.point1).multiplyScalar(1/e.physical(1)),pb=vec().copy(c.point2).multiplyScalar(1/e.physical(1));
  out.push({i,j,distance:c.distance/e.physical(1),a:localOf(a,pa),b:localOf(b,pb)});
 }return out;}
 function insideSlope(o,p){const mid=o.wedgit.n*UNIT,r=Math.max(Math.abs(p.x),Math.abs(p.y));return r<=mid+SEAM&&r>=(o.wedgit.n-1)*UNIT-EDGE-SEAM;}
 function vertices(o){return [0,1,2,3].flatMap(i=>[-1,1].flatMap(s=>profile(o.wedgit.n).map(([r,z])=>{const a=i*Math.PI/2,x=r,y=s*r;return localPoint(o,vec(x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z));})));}
 function straddles(a,b){const values=vertices(b).map(v=>localOf(a,v).z),half=H-EDGE*Math.SQRT2;return Math.min(...values)<-half&&Math.max(...values)>half;}
 function inspect(detail=false){
  const nr=normal(red),nb=normal(blue),rb=contacts(red,blue),ry=contacts(red,yellow),ys=contacts(yellow,e.table);
  const rg=greens.map(g=>contacts(red,g)),bg=greens.map(g=>contacts(blue,g)),gg=contacts(green1,green2);
  const centers=greens.map(g=>localOf(red,position(g))),bc=localOf(red,position(blue));
  const sameSide=centers[0].z*centers[1].z>0,side=Math.sign(centers[0].z)||1;
  const oppositeBlueSides=position(green1).sub(position(blue)).dot(nb)*position(green2).sub(position(blue)).dot(nb)<0;
  const centerInOpening=centers.every(v=>Math.max(Math.abs(v.x),Math.abs(v.y))<3*UNIT+EDGE+SEAM);
  const twoFiniteInnerFits=greens.every((g,i)=>{
   // At least one genuine inner-slope witness on each enclosing part, and
   // current center lies between red and blue's inward sloping surfaces.
   const onRed=rg[i].some(c=>insideSlope(red,c.a)&&c.a.z*side>=-SEAM);
   const onBlue=bg[i].some(c=>insideSlope(blue,c.a));
   return onRed&&onBlue&&Math.abs(normal(g).dot(nr))>.94;
  });
  const ggBelts=gg.some(c=>Math.abs(c.a.z)<EDGE*Math.SQRT2+SEAM&&Math.abs(c.b.z)<EDGE*Math.SQRT2+SEAM&&Math.max(Math.abs(c.a.x),Math.abs(c.a.y))>2*UNIT-2*EDGE-SEAM&&Math.max(Math.abs(c.b.x),Math.abs(c.b.y))>2*UNIT-2*EDGE-SEAM);
  // The maker requires wedging between the red/blue inner slopes, not direct
  // green-to-green contact. A naturally retained fit may have a visible seam.
  // Keep ggBelts diagnostic only; never force the author's tightest closure.
  const module=rb.some(c=>insideSlope(red,c.a))&&Math.abs(nr.dot(nb))<.25&&straddles(red,blue)&&straddles(blue,red)&&sameSide&&bc.z*side<0&&oppositeBlueSides&&centerInOpening&&twoFiniteInnerFits;
  // A red corner is really in the yellow cavity, with both pieces crosswise.
  // No named corner, world location, construction history or green identity.
  const redInYellow=ry.some(c=>insideSlope(yellow,c.b))&&Math.abs(normal(yellow).dot(nr))<.25;
  // The double-bevel base has two equivalent faces. Test gravity-relative
  // support, never the sign of the author's chosen local face.
  const base=ys.length>0&&redInYellow&&position(red).y>position(yellow).y;
  const result={module,base,redBlueCrossing:rb.length>0&&straddles(red,blue)&&straddles(blue,red),centerInOpening,twoFiniteInnerFits,opposingGreenBelts:ggBelts,handsFree:e.empty(),quiet:e.quiet(all,2,.08)};
  if(detail)Object.assign(result,{greenCentersInRed:centers.map(v=>v.toArray()),blueCenterInRed:bc.toArray(),redBlue:rb,redGreen:rg,blueGreen:bg,greenGreen:gg,redYellow:ry});
  return result;
 }
 return inspect;
}
