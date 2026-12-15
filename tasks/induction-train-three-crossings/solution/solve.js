// Public motor schedules. The decision uses the green trucks' positions on
// screen and remembers which suffix was chosen for this attempt.
const power='accelerate', brake='brake', coast='coast', wait='wait';
export const prefix=[power,wait,coast,wait,brake];
export const afterPair=[power,coast,brake,wait,wait,wait,power,wait,wait,wait,wait,wait];
export const betweenPartners=[wait,wait,power,wait,coast,brake,coast,power,wait,wait,wait];
let suffix;
export default {
 next(s){
  if(s.phase!=='active')return null;
  const step=Math.round(s.time/.25);
  if(step<prefix.length){suffix=undefined;return {action:prefix[step]};}
  if(step===prefix.length){
   // The closest departing truck is in the same spot in both layouts.
   // Is a partner following it on the near side of the board?
   const following=s.traffic.some(c=>c.road===2&&c.z>0&&c.z<4);
   suffix=following?betweenPartners:afterPair;
  }
  return {action:suffix[step-prefix.length]??wait};
 }
};
