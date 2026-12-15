// Match the actual coplanar exposed picture. Material IDs select their permanent
// printed patches, but never appear in the target layout or comparison keys.
const dot = (a,b) => a.reduce((s,x,i)=>s+x*b[i],0);
const sub = (a,b) => a.map((x,i)=>x-b[i]);
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const axis = (R,j) => R.map(row=>row[j]);
const mul = (v,k) => v.map(x=>x*k);
const EPS = 1e-6;

export function createArtGoal({patches, layout}) {
  const expected = new Map(layout.map(cell=>[`${cell.x},${cell.y}`,cell.art]));
  if (expected.size !== 12) throw Error('The native W goal needs twelve distinct cells.');
  return function isArtGoal(state, session = null) {
    if (session) return false;
    const ids = Object.keys(state.c);
    if (ids.length !== 12 || Object.values(state.stacks).some(pile=>pile.length!==1)) return false;
    const reference = ids[0], origin = state.c[reference], R0 = state.R[reference];
    const ex = axis(R0,0), ey = axis(R0,1);
    // Every axis-aligned presentation of either side of the common panel plane.
    // A common proper rotation or translation changes none of these local tests.
    const frames = [[ex,ey],[ey,mul(ex,-1)],[mul(ex,-1),mul(ey,-1)],[mul(ey,-1),ex]];
    for (const [U,V0] of frames) for (const side of [1,-1]) {
      const V = mul(V0,side), N = cross(U,V), cells=[];
      let valid=true;
      for (const id of ids) {
        const relative=sub(state.c[id],origin), R=state.R[id];
        if (Math.abs(dot(relative,N))>EPS) {valid=false;break;}
        const x=dot(relative,U),y=dot(relative,V);
        if (Math.abs(x-Math.round(x))>EPS || Math.abs(y-Math.round(y))>EPS) {valid=false;break;}
        const localX=axis(R,0),localY=axis(R,1),normal=axis(R,2);
        const facing=dot(normal,N);
        if (Math.abs(Math.abs(facing)-1)>EPS) {valid=false;break;}
        const matrix=[dot(localX,U),dot(localY,U),dot(localX,V),dot(localY,V)];
        if (matrix.some(v=>Math.abs(v-Math.round(v))>EPS)) {valid=false;break;}
        const face=facing>0?'front':'reverse';
        const art=patches[id]?.[face]?.[matrix.map(Math.round).join(',')];
        if (!art) {valid=false;break;}
        cells.push({x:Math.round(x),y:Math.round(y),art});
      }
      if (!valid) continue;
      const minX=Math.min(...cells.map(p=>p.x)),minY=Math.min(...cells.map(p=>p.y)),occupied=new Set();
      for (const cell of cells) {
        const key=`${cell.x-minX},${cell.y-minY}`;
        if (occupied.has(key) || expected.get(key)!==cell.art) {valid=false;break;}
        occupied.add(key);
      }
      if (valid && occupied.size===12) return true;
    }
    return false;
  };
}
