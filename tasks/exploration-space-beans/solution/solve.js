// One rear/bottom view exposes the rings needed by the public construction.
export default {next(s,c){
 const n=c.decision??c.step;
 if(n===1)return {action:'look',horizontal:180,vertical:-60};
 const op=s.reference[n-2];if(!op)return null;
 const key=op.kind==='slide'?`ring-${op.side}-${op.face}`:op.kind==='twist'?`end-${op.side}`:`disk-${op.face}`;
 const p=s.targets[key];if(!p)throw Error('Reference target is not visible: '+key);
 return {action:op.kind,x:p.x,y:p.y,steps:op.steps};
}};
