// Shared rendered/contact dimensions (mm) and material densities (g/mm^3).
// Dimensions and densities are disclosed reconstruction parameters, not
// measured production specifications. The topology comes from US4489944.
export const BODY={bottom:-40,join:-14,top:44,radius:26,wall:.85,density:.00105};
export const WINDOW={lo:-11,hi:13,half:8.5*Math.PI/180};
export const MOVING={r:8,h:22,top:22,bottom:-25,density:.0078};
export const SHAFT={outer:9.4,inner:8.5,lo:-36,hi:35,density:.00105};
export const HOUSING={outer:14.7,inner:9.5,lo:-11.4,hi:13.6,density:.00105};
export const BOTTOM_PROFILE=[[9.6,-33],[14.5,-33],[18,-27],[9.6,-27]];
export const STATIC_DENSITY=.0078;
export const shellRadius=y=>y<=BODY.join?Math.sqrt(Math.max(0,BODY.radius**2-(y-BODY.join)**2)):BODY.radius*Math.pow(Math.max(0,1-((y-BODY.join)/(BODY.top-BODY.join))**2),.65);
export const supportHeight=angle=>{
 const c=Math.cos(angle),s=Math.abs(Math.sin(angle));
 if(c>=0)return BODY.radius-BODY.join*c;
 let bottom=Infinity;
 for(let y=BODY.bottom;y<=BODY.top+1e-8;y+=.025)bottom=Math.min(bottom,y*c-shellRadius(y)*s);
 return-bottom;
};
function integrate(lo,hi,area,density,step=.02){let mass=0,moment=0,inertia=0;
 for(let y=lo;y<hi;y+=step){const h=Math.min(step,hi-y),mid=y+h/2,a=area(mid),dm=a.area*h*density;mass+=dm;moment+=dm*mid;inertia+=dm*(a.radialMoment+mid*mid);}
 return{mass,y:moment/mass,inertia};
}
export const shellMass=integrate(BODY.bottom,BODY.top,y=>{const r=shellRadius(y),ri=Math.max(0,r-BODY.wall);return{area:Math.PI*(r*r-ri*ri),radialMoment:(r*r+ri*ri)/4};},BODY.density);
const annulus=(g)=>{const mass=Math.PI*(g.outer**2-g.inner**2)*(g.hi-g.lo)*g.density,y=(g.lo+g.hi)/2;return{mass,y,inertia:mass*((g.outer**2+g.inner**2)/4+(g.hi-g.lo)**2/12+y*y)};};
export const bottomMass=integrate(-33,-27,y=>{const r=14.5+(y+33)*3.5/6;return{area:Math.PI*(r*r-9.6**2),radialMoment:(r*r+9.6**2)/4};},STATIC_DENSITY);
export const movingMass=Math.PI*MOVING.r**2*MOVING.h*MOVING.density;
// The four eight-tooth bevel rings and smaller direct-drive band.
const ringMass=integrate(-1.65,1.65,y=>{const ro=21-(21-17.4)*Math.max(0,(Math.abs(y)-.15)/1.5),fraction=8*30/360;return{area:Math.PI*(17.4**2-14.8**2+fraction*(ro*ro-17.4**2)),radialMoment:(ro*ro+14.8**2)/4};},BODY.density);
const ringY=[10,5.6,1.2,-3.2];
const freeRings=ringY.map(y=>({...ringMass,y,inertia:ringMass.inertia+ringMass.mass*y*y}));
const directBand=annulus({outer:17.8,inner:14.8,lo:-9.25,hi:-5.95,density:BODY.density});
const fixed=[shellMass,bottomMass,annulus(HOUSING),annulus(SHAFT),...freeRings,directBand];
export function massProperties(ballast){
 const mass=fixed.reduce((a,p)=>a+p.mass,0)+movingMass;
 const moment=fixed.reduce((a,p)=>a+p.mass*p.y,0)+movingMass*ballast;
 return{mass,cg:moment/mass,inertia:fixed.reduce((a,p)=>a+p.inertia,0)+movingMass*(MOVING.r**2/4+MOVING.h**2/12+ballast*ballast),movingMass,parts:fixed};
}
export function energyHeight(angle,ballast){return supportHeight(angle)+massProperties(ballast).cg*Math.cos(angle);}
export function energySlope(angle,ballast){
 const cg=massProperties(ballast).cg;
 if(Math.cos(angle)>=0)return-(cg-BODY.join)*Math.sin(angle);
 const h=.0003;return(energyHeight(angle+h,ballast)-energyHeight(angle-h,ballast))/(2*h);
}
export function stableUpright(ballast){return massProperties(ballast).cg<BODY.join;}

// These are the exact ellipsoid/capsule primitives drawn for a hand. Their
// support functions give finite contact with the same table plane at y=0.
export const HAND={palm:[5.4,7.5,3.4],fingerRadius:1.45,fingerLength:10,fingerTilt:.35,
 fingerOffsets:[-3.2,0,3.2],fingerCentre:[0,1.8,-3.2],nailRadii:[1.03,1.8,.25],
 thumbRadius:1.9,thumbLength:8,thumbTilt:1.1,thumbCentre:[-5,-4,-2]};
export function handClearance(state,name,base=state.base){
 const h=state.hands[name];if(!h)return Infinity;
 const az=h.azimuth+(h.part==='base'?base-state.heldAngle[name]:0),y=h.y??(h.part==='body'?23:-25),r=shellRadius(y)+3;
 const tilt=state.pose,roll=state.roll||0,n=[Math.sin(tilt)*Math.cos(roll),Math.cos(tilt),Math.sin(tilt)*Math.sin(roll)];
 const nh=[Math.cos(az)*n[0]-Math.sin(az)*n[2],n[1],Math.sin(az)*n[0]+Math.cos(az)*n[2]];
 const centre=supportHeight(tilt)+(state.height||0)+n[0]*Math.sin(az)*r+n[1]*y+n[2]*Math.cos(az)*r;
 const dot=c=>nh.reduce((a,v,i)=>a+v*c[i],0),ellipsoid=(c,rs)=>centre+dot(c)-Math.hypot(...rs.map((v,i)=>v*nh[i]));
 const capsule=(c,radius,length,angle)=>centre+dot(c)-radius-Math.abs(-Math.sin(angle)*nh[0]+Math.cos(angle)*nh[1])*length/2;
 let bottom=ellipsoid([0,0,0],HAND.palm);
 for(const off of HAND.fingerOffsets){bottom=Math.min(bottom,capsule([off,1.8,-3.2],HAND.fingerRadius,HAND.fingerLength,HAND.fingerTilt),ellipsoid([off+1.6,6,-4.45],HAND.nailRadii));}
 return Math.min(bottom,capsule(HAND.thumbCentre,HAND.thumbRadius,HAND.thumbLength,HAND.thumbTilt));
}
