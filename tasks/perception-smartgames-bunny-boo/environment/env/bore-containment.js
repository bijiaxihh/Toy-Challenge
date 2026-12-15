// Pure score geometry. Coordinates are millimetres in the yellow block frame.
// Match the three convex parts produced by engine.cylinder(radius=16,length=38):
// a 64-sided body between +/-18.8 and the two 0.2 mm inset end caps.
export function rabbitBodyPrisms(){
 const n=64,r=16,capRadius=r*Math.cos(Math.PI/n);
 return [[r,-18.8,18.8],[capRadius,-19,-18.8],[capRadius,18.8,19]].map(([radius,low,high])=>({
  vertices:[low,high].flatMap(y=>Array.from({length:n},(_,i)=>[radius*Math.sin(i*2*Math.PI/n),y,radius*Math.cos(i*2*Math.PI/n)])),
  edges:Array.from({length:n},(_,i)=>[[i,(i+1)%n],[n+i,n+(i+1)%n],[i,n+i]]).flat()
 }));
}

export function boreContainment(prisms,{radius=23,facets=24,halfDepth=14,tolerance=.3}={}){
 const all=prisms.flatMap(p=>p.vertices),minY=Math.min(...all.map(p=>p[1])),maxY=Math.max(...all.map(p=>p[1]));
 const clipped=[],sections=[{plane:-halfDepth,points:[]},{plane:halfDepth,points:[]}];
 for(const {vertices,edges}of prisms){
  for(const p of vertices)if(p[1]>=-halfDepth&&p[1]<=halfDepth)clipped.push(p);
  for(const [a,b]of edges){
   const p=vertices[a],q=vertices[b],dy=q[1]-p[1];if(Math.abs(dy)<1e-10)continue;
   for(const section of sections){const t=(section.plane-p[1])/dy;if(t<0||t>1)continue;const hit=p.map((v,k)=>v+(q[k]-v)*t);clipped.push(hit);section.points.push(hit);}
  }
 }
 const apothem=radius*Math.cos(Math.PI/facets),overrun=p=>{
  let worst=-Infinity;for(let i=0;i<facets;i++){const a=(i+.5)*2*Math.PI/facets;worst=Math.max(worst,p[0]*Math.cos(a)+p[2]*Math.sin(a)-apothem);}return worst;
 };
 const maxBoreOverrun=clipped.length?Math.max(...clipped.map(overrun)):Infinity;
 // The finite body, including an angled end cap, reaches both openings. Its
 // axis need not cross either opening: a tilted end's rim may touch the bridge.
 const spansSlab=minY<=-halfDepth+tolerance&&maxY>=halfDepth-tolerance;
 return{bodyMinY:minY,bodyMaxY:maxY,clippedVertexCount:clipped.length,spansSlab,maxBoreOverrun,
  contained:spansSlab&&clipped.length>0&&maxBoreOverrun<=tolerance,
  sections:sections.map(s=>({plane:s.plane,vertexCount:s.points.length,maxBoreOverrun:s.points.length?Math.max(...s.points.map(overrun)):null}))};
}
