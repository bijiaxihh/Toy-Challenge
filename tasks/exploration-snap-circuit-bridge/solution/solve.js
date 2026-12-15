import {pick,moveTo} from './controller.js';
import {bestPlan} from '../env/circuit.js';
export default {next(s,c){
 const plan=bestPlan(s.terminalNodes);if(!plan)throw Error('No conductive arrangement');
 const actions=[()=>pick(s,'battery','left'),()=>moveTo(s,'battery',[0,289.5,0],[0,0,0],'left'),()=>({action:'look',horizontal:168,vertical:5,zoom:120}),()=>({action:'look',vertical:40,zoom:-120})];
 plan.placements.forEach((p,i)=>{if(plan.assigned[i]===[1,4,7][i])return;const id='bridge'+(i+1);
  actions.push(()=>pick(s,id,'right'),()=>({action:'move',hand:'right',lift:16}),()=>moveTo(s,id,[p.center[0],33.5,p.center[2]],[0,p.yaw,0],'right'),()=>({action:'release',hand:'right'}));
 });
 actions.push(()=>moveTo(s,'battery',[0,39.5,0],[0,0,0],'left'),()=>({action:'release',hand:'left'}),()=>({action:'switch'}));
 return actions[c.step-1]?.()??null;
}};
