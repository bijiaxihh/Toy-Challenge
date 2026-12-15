export const C = Object.freeze({dt:1/240,g:9.81,ballRadius:.12,ballMass:.032,rimY:1.65,rimRadius:.48,tubeRadius:.20,tubeBottom:.23,tubeTop:1.30,baseRadius:.62,baseHeight:.17,baseCurve:1.21,reload:.20,lift:.20,stable:.20});
export const COLORS = Object.freeze([{id:'ball-1',hex:'#f4a936'},{id:'ball-2',hex:'#f4a936'},{id:'ball-3',hex:'#f4a936'}]);
export const RELEASE = Object.freeze({x:0,y:1.08,z:3.2});
export const VELOCITY = Object.freeze({x:0,y:-6.25,z:-2.60});
export const Q = {
 mul(a,b){return{x:a.w*b.x+a.x*b.w+a.y*b.z-a.z*b.y,y:a.w*b.y-a.x*b.z+a.y*b.w+a.z*b.x,z:a.w*b.z+a.x*b.y-a.y*b.x+a.z*b.w,w:a.w*b.w-a.x*b.x-a.y*b.y-a.z*b.z};},
 axis(a,x=0,y=1,z=0){const s=Math.sin(a/2);return{x:x*s,y:y*s,z:z*s,w:Math.cos(a/2)};},
 rotate(q,p){const t={x:2*(q.y*p.z-q.z*p.y),y:2*(q.z*p.x-q.x*p.z),z:2*(q.x*p.y-q.y*p.x)};return{x:p.x+q.w*t.x+q.y*t.z-q.z*t.y,y:p.y+q.w*t.y+q.z*t.x-q.x*t.z,z:p.z+q.w*t.z+q.x*t.y-q.y*t.x};},
 inverse(q){return{x:-q.x,y:-q.y,z:-q.z,w:q.w};}
};
export function basePoints(){const v=[];for(let j=0;j<=8;j++){const r=C.baseRadius*j/8,y=C.baseCurve-Math.sqrt(C.baseCurve*C.baseCurve-r*r);for(let i=0;i<48;i++){const a=i*Math.PI/24;v.push(r*Math.cos(a),y,r*Math.sin(a));}}for(let i=0;i<48;i++){const a=i*Math.PI/24;v.push(C.baseRadius*Math.cos(a),C.baseHeight,C.baseRadius*Math.sin(a));}v.push(0,C.baseHeight,0);return v;}
export function wallSegment(r0,y0,r1,y1,index,count,thickness=.025){const a0=index*2*Math.PI/count,a1=(index+1)*2*Math.PI/count,out=[];for(const [r,y] of [[r0,y0],[r1,y1]])for(const a of [a0,a1])for(const d of [-thickness/2,thickness/2])out.push((r+d)*Math.cos(a),y,(r+d)*Math.sin(a));return out;}
export function initial(seed=1){const angle=.46,phase=0;const rotation=Q.mul(Q.axis(phase),Q.axis(angle,1,0,0));const points=basePoints();let min=0;for(let i=0;i<points.length;i+=3)min=Math.min(min,Q.rotate(rotation,{x:points[i],y:points[i+1],z:points[i+2]}).y);return{rotation,position:{x:0,y:-min+.003,z:0},angular:{x:.15,y:[3.1,2.3][Math.abs(seed-1)%2],z:.15}};}
