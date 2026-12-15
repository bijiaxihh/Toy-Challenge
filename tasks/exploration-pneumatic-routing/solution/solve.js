const pick=(s,id,hand='right')=>{const p=s.objects[id].pixel;if(!p)throw Error(`No visible surface of ${id}`);return {action:'pick',x:p.x/960,y:p.y/720,hand};};
export default {next(s,c){
 const sign=s.seed%2?1:-1;
 switch(c.step){
  case 1:return {action:'look',horizontal:-sign*105-s.view.horizontal,vertical:20-s.view.vertical};
  case 2:return pick(s,'pin','left');
  case 3:return {action:'move',hand:'left',right:-sign*65,lift:140-s.objects.pin.position[1]};
  case 4:return pick(s,'barrel','right');
  case 5:{const [x,y,z,w]=s.objects.barrel.quaternion;return {action:'rotate',hand:'right',pitch:Math.round(Math.atan2(s.fork[2]-s.baseAnchor[2],s.fork[1]-s.baseAnchor[1])*180/Math.PI*4)/4-2*Math.atan2(x,w)*180/Math.PI};}
  case 6:return {action:'move',hand:'left',right:-s.objects.pin.position[0],lift:140-s.objects.pin.position[1],away:s.objects.pin.position[2]+65};
  case 7:return {action:'release',hand:'left'};
  case 8:return {action:'release',hand:'right'};
  case 9:return {action:'front'};
  case 10:return pick(s,'load','right');
  case 11:return {action:'move',hand:'right',lift:205-s.objects.load.position[1]};
  case 12:return {action:'move',hand:'right',right:-s.objects.load.position[0],away:s.objects.load.position[2]-25};
  case 13:return {action:'move',hand:'right',lift:176.2-s.objects.load.position[1]};
  case 14:return {action:'release',hand:'right'};
  case 15:case 16:return {action:'pump',stroke:1};
  default:return null;
 }
}};
