// Merge adjacent triangulation faces only when their union is convex.
// This preserves holes/material exactly while avoiding needle-shaped prisms.
export function convexParts(triangles, points) {
  const cross=(a,b,c)=>(b.x-a.x)*(c.y-b.y)-(b.y-a.y)*(c.x-b.x);
  let parts=triangles.map(t=>{
    const p=[...t];if(cross(...p.map(i=>points[i]))<0)p.reverse();return p;
  });
  function merged(a,b){
    for(let i=0;i<a.length;i++)for(let j=0;j<b.length;j++){
      if(a[i]!==b[(j+1)%b.length]||a[(i+1)%a.length]!==b[j])continue;
      const p=[];
      for(let k=1;k<=a.length;k++)p.push(a[(i+k)%a.length]);
      for(let k=2;k<b.length;k++)p.push(b[(j+k)%b.length]);
      if(new Set(p).size!==p.length)continue;
      if(p.every((v,k)=>cross(points[v],points[p[(k+1)%p.length]],points[p[(k+2)%p.length]])>=-1e-9))return p;
    }
    return null;
  }
  let changed=true;
  while(changed){
    changed=false;
    outer:for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
      const p=merged(parts[i],parts[j]);
      if(p){parts[i]=p;parts.splice(j,1);changed=true;break outer;}
    }
  }
  return parts;
}

// Exact area, centroid and covariance of a uniform convex polygon.
export function polygonMoments(vertices) {
  let area=0,x=0,y=0,xx=0,yy=0,xy=0;
  for(let i=1;i<vertices.length-1;i++){
    const t=[vertices[0],vertices[i],vertices[i+1]], [a,b,c]=t;
    const w=Math.abs((b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x))/2;
    const sx=t.reduce((n,p)=>n+p.x,0),sy=t.reduce((n,p)=>n+p.y,0);
    area+=w;x+=w*sx/3;y+=w*sy/3;
    xx+=w*(sx*sx+t.reduce((n,p)=>n+p.x*p.x,0))/12;
    yy+=w*(sy*sy+t.reduce((n,p)=>n+p.y*p.y,0))/12;
    xy+=w*(sx*sy+t.reduce((n,p)=>n+p.x*p.y,0))/12;
  }
  if(!(area>0))throw Error('Degenerate solid polygon');
  x/=area;y/=area;
  return {area,x,y,xx:xx/area-x*x,yy:yy/area-y*y,xy:xy/area-x*y};
}
