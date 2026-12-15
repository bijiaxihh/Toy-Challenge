import {q} from './engine.js';
// CA2310543C Fig.2 and pp.4d–6: square perimeter, diamond radial section,
// equilateral octahedron cap and graded nesting sizes. Dimensions are openly
// approximated (25 mm cap width); 0.6 mm edge truncation represents flat native
// molding belts. Green has opposed blind cavities, not a large through bore.
export const UNIT=12.5, H=UNIT*Math.SQRT2, EDGE=.6;
export function profile(n){
 const mid=n*UNIT,outer=mid+UNIT,inner=mid-UNIT;
 return [[outer-EDGE,EDGE*Math.SQRT2],[mid+EDGE,H-EDGE*Math.SQRT2],[mid-EDGE,H-EDGE*Math.SQRT2],
 ...(n===1?[[0,.6],[0,-.6]]:[[inner+EDGE,EDGE*Math.SQRT2],[inner+EDGE,-EDGE*Math.SQRT2]]),
 [mid-EDGE,-H+EDGE*Math.SQRT2],[mid+EDGE,-H+EDGE*Math.SQRT2],[outer-EDGE,-EDGE*Math.SQRT2]];
}
export function addWedgit(e,o,n){
 const p=profile(n),k=p.length;
 // Four nonoverlapping convex miter sectors. The exact same finite solids
 // supply the displayed surfaces and collision geometry.
 const points=[-1,1].flatMap(s=>p.map(([r,h])=>[r,s*r,h]));
 const faces=[];
 for(let j=1;j<k-1;j++)faces.push([0,j+1,j],[k,k+j,k+j+1]);
 for(let j=0;j<k;j++){const t=(j+1)%k;faces.push([j,t,k+t],[j,k+t,k+j]);}
 for(let side=0;side<4;side++)e.convex(o,points,faces,[0,0,0],q(0,0,side*90));
 o.wedgit={n,outer:2*(n+1)*UNIT,thickness:2*(H-EDGE*Math.SQRT2),terminal:n===1};
}
