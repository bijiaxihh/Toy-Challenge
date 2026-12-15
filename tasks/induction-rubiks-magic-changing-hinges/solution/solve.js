const point=(s,i,e=null)=>{const p=e===null?s.objects[i].pixel:s.objects[i].edges[e];if(!p)throw Error(`Panel ${i} ${e===null?'surface':'edge'+e} not visible`);return{x:p.x/960,y:p.y/720};};
const near=(a,b)=>Math.abs(a-b)<1e-6;
export default{next(s,c){if(s.phase!=='active')return null;if(c.step===1)return{action:'hold',...point(s,1)};if(c.step===2)return{action:'grip',...point(s,4)};
 const moves=[['x',3],['y',1],['x',2],['y',1],['x',2],['y',0]],k=Math.floor((c.step-3)/2);if(k>=6)return null;if(c.step%2===0)return{action:'fold',degrees:180};
 const [coord,value]=moves[k],row=coord==='x'?0:1,R=s.state.R[4],center=s.state.c[4],dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0]];const e=dirs.findIndex(v=>near(center[row]+.5*R[row].reduce((t,x,j)=>t+x*v[j],0),value));if(e<0)throw Error('No source edge');return{action:'edge',...point(s,4,e)};
}};
