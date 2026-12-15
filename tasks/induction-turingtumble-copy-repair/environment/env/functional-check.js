// Dependency-injected, private functional evidence. No renderer or task history.
// The 0.05 rad endpoint tolerance is the existing native functional-gate value.
export const COPY_CHECK = Object.freeze({seconds:30, dt:.25, endpointTolerance:.05, stableSamples:3});
const INPUTS = [[0,0],[0,1],[1,0],[1,1]];
const label = value => value === 0 ? 'L' : value === 1 ? 'R' : null;

export function checkCopyFunction(startParts, {createMechanism, seed=1, limit=Math.PI/2}={}) {
  const {seconds,dt,endpointTolerance:eps,stableSamples}=COPY_CHECK;
  const endpoint = angle => !Number.isFinite(angle) ? null
    : Math.abs(angle)<=eps ? 0 : Math.abs(angle-limit)<=eps ? 1 : null;
  const failAll = reason => ({pass:false,cases:INPUTS.map(([A,B])=>({input:{A:label(A),B:label(B)},pass:false,reason}))});
  if(typeof createMechanism!=='function'||!Number.isFinite(limit)||limit<=2*eps)return failAll('invalid-checker-configuration');
  if(!Array.isArray(startParts))return failAll('invalid-start-snapshot');
  let source;
  try{source=structuredClone(startParts);}catch{return failAll('uncloneable-start-snapshot');}
  const cases=INPUTS.map(([wantedA,wantedB])=>{
    const evidence={input:{A:label(wantedA),B:label(wantedB)},pass:false,preparation:[]};
    let sim;
    try{
      // Every case starts from the same chosen setup, including arbitrary extra
      // fields such as angularVelocity. Never find or reset a dispatcher.
      sim=createMechanism(seed,{parts:structuredClone(source)});
      if(!sim?.s||!Array.isArray(sim.s.parts)||!Array.isArray(sim.s.balls)||
         typeof sim.submit!=='function'||typeof sim.advance!=='function'||typeof sim.hasPendingRelease!=='function')
        return {...evidence,reason:'invalid-mechanism-interface'};
      const register=(column,row)=>{
        const mounted=sim.s.parts.filter(p=>p?.placed&&p.c===column&&p.r===row&&p.type!=='Washer');
        if(mounted.length!==1||mounted[0].type!=='Gearbit')return null;
        const p=mounted[0];
        return p.id!==undefined&&sim.s.parts.filter(q=>q.id===p.id).length===1?p:null;
      };
      const A=register(2,5),B=register(8,5);
      if(!A||!B)return {...evidence,reason:'missing-or-ambiguous-public-register',registers:{A:!!A,B:!!B}};
      const values=()=>({A:label(endpoint(A.angle)),B:label(endpoint(B.angle)),angles:{A:A.angle,B:B.angle}});
      const submit=(action,advance=true)=>{
        const result=sim.submit(action);
        evidence.preparation.push({action:{...action},accepted:result?.accepted===true});
        if(result?.accepted!==true)return false;
        if(advance)sim.advance(dt);
        return true;
      };
      // Two equal-duration slots per register allow an ordinary toggle away and
      // back when a chosen input begins between stops. Already-set inputs wait.
      // Group turns are handled by the actual mechanism, not copied to members.
      for(const [name,p,wanted] of [['A',A,wantedA],['B',B,wantedB]]){
        for(let slot=0;slot<2;slot++){
          const action=endpoint(p.angle)===wanted?{action:'wait'}:{action:'turn',part:p.id};
          if(!submit(action))return {...evidence,reason:'input-preparation-rejected',register:name,actual:values()};
        }
      }
      // Recheck BOTH after all coupled input actions. A later B turn may have
      // moved A; an accepted turn can also have been stopped by opposing limits.
      evidence.preset=values();
      if(endpoint(A.angle)!==wantedA||endpoint(B.angle)!==wantedB)
        return {...evidence,reason:'independent-input-preset-unreachable'};
      if(!submit({action:'refill'}))return {...evidence,reason:'refill-rejected'};
      evidence.atStart=values();
      if(endpoint(A.angle)!==wantedA||endpoint(B.angle)!==wantedB)
        return {...evidence,reason:'input-preset-not-retained'};
      if(sim.s.balls.length||sim.s.started||sim.s.disturbed)
        return {...evidence,reason:'refill-did-not-produce-clean-start'};
      const started=sim.submit({action:'start',color:'blue'});
      if(started?.accepted!==true)return {...evidence,reason:'blue-start-rejected'};
      const startTime=sim.s.time,tail=[];
      const completion=()=>!sim.hasPendingRelease()&&sim.s.balls.length>0&&sim.s.balls.some(ball=>
        ball.mode==='caught'&&sim.s.parts.some(p=>p.placed&&p.type==='Interceptor'&&p.id===ball.cup))&&
        sim.s.balls.every(ball=>ball.mode==='caught'||ball.mode==='tray');
      for(let n=0;n<Math.round(seconds/dt);n++){
        sim.advance(dt);
        tail.push({A:A.angle,B:B.angle,complete:completion()});
        if(tail.length>stableSamples)tail.shift();
      }
      evidence.elapsed=sim.s.time-startTime;
      evidence.final=values();
      evidence.balls=sim.s.balls.map(ball=>({color:ball.color,mode:ball.mode,
        cup:ball.cup===undefined?null:sim.s.parts.filter(p=>p.id===ball.cup).map(p=>({type:p.type,column:p.c,row:p.r}))}));
      evidence.completed=completion();
      evidence.stable=tail.length===stableSamples&&tail.every(q=>
        endpoint(q.A)===wantedA&&endpoint(q.B)===wantedA&&q.complete)&&
        ['A','B'].every(row=>Math.max(...tail.map(q=>q[row]))-Math.min(...tail.map(q=>q[row]))<=eps);
      const timed=Number.isFinite(evidence.elapsed)&&Math.abs(evidence.elapsed-seconds)<1e-6;
      evidence.pass=timed&&sim.s.started===true&&sim.s.disturbed===false&&evidence.completed&&evidence.stable;
      evidence.reason=evidence.pass?null:!timed?'physics-duration-mismatch':
        sim.s.disturbed?'autonomous-run-disturbed':!evidence.completed?'incomplete-physical-outcome':
        endpoint(A.angle)!==wantedA||endpoint(B.angle)!==wantedA?'incorrect-copy-output':'unsettled-endpoint-output';
      return evidence;
    }catch(error){return {...evidence,reason:'simulation-error',error:String(error?.message??error)};}
    finally{try{sim?.destroy?.();}catch{/* A private check must not break live task execution. */}}
  });
  return {pass:cases.every(c=>c.pass),cases,seconds,endpointTolerance:eps,
    stableWindow:(stableSamples-1)*dt};
}
