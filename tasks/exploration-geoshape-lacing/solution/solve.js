// Complete public-action reference. The camera reveals the rear board; the
// relative moves then follow its actual plane. Snapshot data are read only.
function to(s,target,duration=1.2){const p=s.points.at(-1);return {action:'move',hand:'right',right:target[0]-p[0],lift:target[1]-p[1],away:p[2]-target[2],duration};}
function point(seed,u,y,n){return seed%2?[u,y,-70+n]:[n,y,-65-u];}
function view(s,horizontal){return {action:'look',horizontal:horizontal-s.view.horizontal};}
export default {next(s,c){
 const positive=s.seed%2?-65:120;
 switch(c.step){
  case 1:return {action:'look',horizontal:-167,vertical:15};
  case 2:{const p=s.pixels[s.points.length-1];if(!p)throw new Error('The free tip is not publicly pickable from the inspection view');return {action:'pick',hand:'right',x:p.x,y:p.y};}
  case 3:return to(s,point(s.seed,30,190,-30));
  case 4:return to(s,point(s.seed,30,190,30));
  case 5:return view(s,positive);
  case 6:return to(s,point(s.seed,-30,250,30));
  case 7:return to(s,point(s.seed,-30,250,-30));
  case 8:return view(s,-145);
  case 9:return to(s,point(s.seed,30,190,-30));
  case 10:return to(s,point(s.seed,30,190,30));
  case 11:return view(s,positive);
  case 12:return to(s,[143,78.5,-35],3);
  case 13:return {action:'release',hand:'right'};
  default:return null;
 }
}};
