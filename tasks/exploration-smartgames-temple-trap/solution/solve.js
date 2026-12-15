import {shortestRoute} from '../env/geometry.js';
export default {next(s,context){
 if(s.phase!=='active')return null;
 if(context.step===1)return {action:'look',vertical:40,horizontal:-17};
 if(context.step===2)return {action:'flip'};
 const next=shortestRoute(s.board,s.pawn)?.[0];
 if(!next)return null;
 if(next.action==='walk')return next;
 const point=s.tilePixels[next.tile];
 return point?{action:'slide',...point}:{action:'look',horizontal:45,vertical:15};
}};
