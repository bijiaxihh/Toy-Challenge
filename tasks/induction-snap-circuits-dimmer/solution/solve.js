const pick=(s,id,hand)=>({action:'pick',x:s.objects[id].pixel.x/960,y:s.objects[id].pixel.y/720,hand});
const pin=(s,id)=>s.terminals.find(t=>t.node===id).position;
const move=(s,id,hand,node,height)=>{const p=s.objects[id].position,t=pin(s,node);return{action:'move',hand,right:t[0]-p[0],lift:t[1]+height-p[1],away:p[2]-t[2]};};
export default {next(s,c){
 const steps=[
  ()=>({action:'press',...s.button.pixel,hand:'left'}),
  ()=>pick(s,'redBoard','right'),()=>move(s,'redBoard','right','wSupply:0',34),
  ()=>({action:'release',hand:'left'}),()=>pick(s,'blackBoard','left'),
  ()=>move(s,'blackBoard','left','wInput:0',30),()=>move(s,'blackBoard','left','wInput:0',4),
  ()=>({action:'release',hand:'left'}),()=>move(s,'redBoard','right','wSupply:0',4),
  ()=>({action:'release',hand:'right'}),()=>({action:'press',...s.button.pixel,hand:'left'}),
  ...Array.from({length:5},()=>()=>({action:'wait'})),()=>({action:'release',hand:'left'})
 ];return steps[c.step-1]?.()??null;
}};
