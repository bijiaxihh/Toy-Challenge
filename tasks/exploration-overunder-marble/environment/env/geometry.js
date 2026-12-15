// SI metres. Bounded physical prototype inspired by photographed Beast open
// troughs and concave changes of running plane; topology/dimensions approximate.
export const radius=.110,ballRadius=.0045;
export const goal={x:-.060,y:.007,z:0,r:.017,mouthAngle:Math.PI/2};
export const tracks=[
 {name:'top',y:.057,p:[[.038,.008],[-.013,.008],[-.013,-.020],[-.012,-.020]]},
 {name:'middle',y:.032,p:[[.010,-.020],[-.040,-.020]]},
 {name:'lower',y:.007,p:[[-.060,.052],[-.060,.014]]}
];
const boxes=[];
const top=0x91a5a0,mid=0x719096,low=0x576e82;
const add=(name,p,s,color,q)=>boxes.push({name,p,s,color,...q?{q}:{}});
for(let i=1;i<tracks[0].p.length;i++){
 const a=tracks[0].p[i-1],b=tracks[0].p[i];
 add('top-floor',[(a[0]+b[0])/2,.05575,(a[1]+b[1])/2],[Math.abs(b[0]-a[0])+.024,.0025,Math.abs(b[1]-a[1])+.024],top);
}
add('middle-floor',[-.009,.03075,-.020],[.062,.0025,.024],mid);
// 48 overlapping 1.875-degree tangential plates, including real curved rims.
// Each plate's local +Y is the running-face normal (sin(theta),cos(theta),0).
const n=48,R=.020,thick=.0025;
for(let i=0;i<n;i++){
 const t=(i+.5)*Math.PI/(2*n),sn=Math.sin(t),cs=Math.cos(t);
 const c=[-.040-R*sn,.032+R*(1-cs),-.020];
 const q=[0,0,-Math.sin(t/2),Math.cos(t/2)],length=R*Math.PI/(2*n)+.00012;
 add('elbow-floor',[c[0]-sn*thick/2,c[1]-cs*thick/2,c[2]],[length,thick,.024],mid,q);
 for(const s of [-1,1])add('elbow-rim',[c[0]+sn*.005,c[1]+cs*.005,c[2]+s*.013],[length,.010,.002],mid,q);
}
// A +X-facing trough, full original 24mm lane width in Y, open in +X.
const sideQ=[0,0,-Math.sin(Math.PI/4),Math.cos(Math.PI/4)];
add('side-floor',[-.06125,.052,.010],[.024,.0025,.084],mid,sideQ);
// Upper rim is continuous; lower rim begins past the curved approach mouth.
add('side-upper-rim',[-.055,.065,.010],[.010,.002,.084],mid);
add('side-lower-rim',[-.055,.039,.0225],[.010,.002,.059],mid);
add('side-back-rim',[-.055,.052,-.033],[.010,.028,.002],mid);
// Open side exit at z=52mm: level gravity can drop freely to the lower catch.
add('lower-floor',[-.060,.00575,.033],[.024,.0025,.062],low);
add('lower-outer-rim',[-.073,.012,.033],[.002,.010,.062],low);
add('catch-end',[-.060,.012,.065],[.026,.010,.002],low);
// Molded supports remain visible physical solids below the running faces.
add('middle-shell-tab',[-.085,.027,-.020],[.043,.004,.006],mid);
add('lower-shell-tab',[-.086,.003,.029],[.030,.004,.006],low);
add('top-shell-tab',[.073,.053,.008],[.052,.004,.006],0x97b0b7);
export {boxes};
export const starts=[[-.007,.057+ballRadius+.0002,-.020]];
