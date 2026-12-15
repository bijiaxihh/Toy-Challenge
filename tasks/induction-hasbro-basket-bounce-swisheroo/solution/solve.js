// Full references through the same public bounce/wait actions, including all observation waits.
// The two seeds begin in the same visible pose but with different initial angular momenta.
export const references = [[1,9,10],[2,3,11]].map((steps,index)=>Array.from({length:index===0?20:19},(_,i)=>steps.includes(i)?'bounce':'wait'));
export default{next(s){return s.phase==='active'?{action:references[Math.abs(Math.trunc(s.seed)-1)%2][Math.round(s.time/.25)]??'wait'}:null;}};
