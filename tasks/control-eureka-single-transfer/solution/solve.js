import {pick,moveTo} from './controller.js';
const plan=[['pick','B','left'],['move','B','left',[44.938,157.645,0],87],
 ['pick','A','right'],['move','A','right',[-48.9945,160.2093,0],-90],['move','A','right',[-48.9328,162.5643,0],-93],['wait',.65],
 ['turn','A','right',null,-75],['move','A','right',[-70,45.05,0],0],['release','right'],['move','B','left',[0,200,0],0],['move','B','left',[0,45.05,0],0],['release','left'],['wait',3]];
export default {next(s,c){const a=plan[c.step-1];if(!a)return null;const [kind,id,hand,p,roll]=a;
 if(kind==='pick')return pick(s,id,hand);if(kind==='release')return {action:'release',hand:id};if(kind==='wait')return {action:'wait',duration:id};
 return moveTo(s,id,kind==='turn'?s.objects[id].position:p,[0,0,roll],hand);}};
