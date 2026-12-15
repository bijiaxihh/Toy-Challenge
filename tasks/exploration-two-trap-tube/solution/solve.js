import {move,pick} from './controller.js';
// Privileged reference: private state identifies the supported exit and target
// poses; all changes to the scene use ordinary public actions.
export default {next(s,c){
 const A=s.supportedSide==='right',sign=A?1:-1,n=c.step;
 if(n===1)return {action:'look',horizontal:0,vertical:45};
 if(n===2)return pick(s,'rod');
 if(n===3)return move(s,'rod',[200,340,90]);
 if(A&&n===4)return move(s,'rod',[430,340,0],'flip');
 if(A&&n===5)return move(s,'rod',[-430,340,0]);
 const k=A?n-2:n;
 if(k===4)return move(s,'rod',[-sign*430,226,30],[sign,0,0]);
 if(k===5)return move(s,'rod',[-sign*215,226,30]);
 if(k===6)return move(s,'rod',[-sign*215,226,30],[sign,0,-.18]);
 if(k===7)return move(s,'rod',[-sign*185,226,30]);
 if(k===8)return move(s,'rod',[-sign*165,226,30],[sign,0,-.1]);
 if(k===9)return move(s,'rod',[-sign*150,226,30],[sign,0,-.025]);
 if(k===10)return move(s,'rod',[-sign*150,225,31],[sign,0,0]);
 if(k===11)return move(s,'rod',[-sign*25,225,31]);
 if(k===12)return {action:'look',horizontal:0,vertical:25};
 if(k===13)return pick(s,'token','left');
 if(k===14)return move(s,'token',[0,150,155],null,'left');
 if(k===15)return {action:'release',hand:'left'};
 return null;
}};
