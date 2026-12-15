// Research artwork in units of one cubie pitch, in each sticker's material frame.
// A cord runs from a gold ring on the centre across one seam to an edge bead.
// quarter selects a printing direction; it is never a world or camera reference.
export const pictureQuarter = Object.freeze({U:1,D:0,R:0,L:2,F:3,B:1});
export const cord = Object.freeze({offset:.16, ringY:.20, beadY:.76});
const rotate=(x,y,q)=>[[x,y],[-y,x],[-x,-y],[y,-x]][q];
export function picturePort(face,[u,v]) {
  const q=pictureQuarter[face], [du,dv]=rotate(0,1,q);
  const center=u===0&&v===0;
  if(!center&&(u!==du||v!==dv))return null;
  const [x,y]=rotate(cord.offset,.5,q),sign=center?1:-1;
  // The ink stops at the material edge on either side of the physical gap.
  // Extend both straight stroke ends to the shared nominal seam for matching.
  return {kind:center?'ring':'bead',point:[x-u,y-v],out:[sign*du,sign*dv]};
}
