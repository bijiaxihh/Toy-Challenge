// Exactly 19 ordinary actions, including explicit lift, grip changes and placement.
// Pixel picks come from the visible rendered surfaces, not private mutations.
export function oracleAction(s){
 const pick=(hand,part)=>({action:'grasp',hand,...s.pixels[part]});
 switch(s.actions){
  case 0:return pick('L','body');
  case 1:return{action:'pose',degrees:90,height:12};case 2:return pick('R','base');
  case 3:return{action:'twist',degrees:108};case 4:return{action:'release',hand:'R'};
  case 5:return{action:'slide',position:-1.8};case 6:return pick('R','base');
  case 7:return{action:'twist',degrees:144};case 8:return{action:'release',hand:'R'};
  case 9:return{action:'slide',position:1.8};case 10:return pick('R','base');
  case 11:return{action:'twist',degrees:216};case 12:return{action:'release',hand:'R'};
  case 13:return{action:'slide',position:-1.8};case 14:return pick('R','base');
  case 15:return{action:'twist',degrees:216};case 16:return{action:'release',hand:'R'};
  case 17:return{action:'pose',degrees:0,height:0};case 18:return{action:'release',hand:'L'};
  default:return null;
 }
}
export default{next:oracleAction};
