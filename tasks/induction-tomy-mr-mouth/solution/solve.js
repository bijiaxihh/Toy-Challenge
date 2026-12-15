export const schedules=[[[2,'blue'],[3,'red'],[14,'yellow'],[15,'green']],[[3,'blue'],[4,'red'],[15,'yellow'],[16,'green']]];
export const references=schedules.map(shots=>Array.from({length:40},(_,i)=>{const shot=shots.find(x=>x[0]===i);return shot?{action:'launch',arm:shot[1]}:{action:'wait'};}));
// End input after the last flip. The shared runner performs ordinary passive
// settlement, exactly as it does when a model stops with a fly still in flight.
export default{next(s,context){const variant=Math.abs(Math.trunc(s.seed)-1)%2;return s.phase==='active'&&context.step<=schedules[variant].at(-1)[0]+1?references[variant][context.step-1]:null;}};
