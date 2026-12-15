// Detection only: an energy-derived upper bound on one-step material motion.
// Geometry, forces, the solver timestep and penetration stop are unchanged.
// SI calculations; this task's physics world stores lengths in millimetres.
export function surfaceSweepPrediction(e, rods, ball, g){
  const mmToM=.001, bodies=[rods.left,rods.right,ball];
  const coefficients=bodies.map((o,i)=>{
    const b=o.body,m=b.mass(),I=b.principalInertia(),com=b.localCom();
    const inertia=[I.x,I.y,I.z].map(x=>x*1e-6);
    if(i===2){
      const radius=g.ball_radius*mmToM;
      return {id:o.id,massKg:m,surfaceC:Math.sqrt(1/m+radius**2/Math.min(...inertia)),
        handC:0,radiusFromComM:radius,inertiaKgM2:inertia,localComMm:{...com}};
    }
    // The compound shaft/handle is axially symmetric about local Y. Use its
    // existing COM and declared inertia, not a guessed rear-pivot inertia.
    const Ymax=Math.max(Math.abs(com.y),Math.abs(g.rod_length-com.y))*mmToM;
    const rmax=Math.max(g.rod_radius,g.handle_radius)*mmToM;
    const Iperp=Math.min(inertia[0],inertia[2]),Iaxis=inertia[1];
    const Yhand=(g.handle_start+g.handle_length/2-com.y)*mmToM;
    return {id:o.id,massKg:m,
      surfaceC:Math.sqrt(1/m+(Ymax**2+rmax**2)/Iperp+rmax**2/Iaxis),
      handC:Math.sqrt(1/m+Yhand**2/Iperp),radiusFromComM:Math.hypot(Ymax,rmax),
      inertiaKgM2:inertia,localComMm:{...com}};
  });
  const pairC=Math.max(...coefficients.flatMap((a,i)=>coefficients.slice(i+1).map(b=>a.surfaceC+b.surfaceC)));
  const powerC=g.hand_force_cap_N*(coefficients[0].handC+coefficients[1].handC)
    +9.81*coefficients.reduce((sum,c)=>sum+Math.sqrt(c.massKg),0);
  const baselineMm=e.world.integrationParameters.normalizedPredictionDistance*e.world.integrationParameters.lengthUnit;
  const xyz=v=>[v.x,v.y,v.z],norm=v=>Math.hypot(...v);
  const pose=o=>({com:xyz(o.body.worldCom()),q:o.body.rotation()});
  function kineticUpper(){
    return bodies.reduce((sum,o,i)=>{
      const v=o.body.linvel(),w=o.body.angvel(),c=coefficients[i];
      // max principal inertia gives a conservative bound without depending
      // on the principal-frame orientation or a shaft-spin approximation.
      return sum+.5*c.massKg*(v.x*v.x+v.y*v.y+v.z*v.z)*1e-6
        +.5*Math.max(...c.inertiaKgM2)*(w.x*w.x+w.y*w.y+w.z*w.z);
    },0);
  }
  let before=null,last=null,count=0,maxPredictionMm=baselineMm,maxActualPairSweepMm=0,maxSweepExcessMm=0,maxKineticExcessJ=0;
  const samples=[],handleContactSamples=[];
  function handleContact(){
    const a=rods.left.colliders[1],b=rods.right.colliders[1],hit=a.contactCollider(b,0);
    const manifolds=[];
    e.world.contactPair(a,b,(m,flipped)=>manifolds.push({flipped,normal:xyz(m.normal()),
      contacts:Array.from({length:m.numContacts()},(_,i)=>({distanceMm:m.contactDist(i),impulse:m.contactImpulse(i)})),
      solverContacts:Array.from({length:m.numSolverContacts()},(_,i)=>({distanceMm:m.solverContactDist(i),point:xyz(m.solverContactPoint(i))}))}));
    return {distanceMm:hit?.distance??null,manifolds};
  }
  return {
    before(dt){
      const kineticUpperJ=kineticUpper();
      const kineticBoundJ=(Math.sqrt(kineticUpperJ)+dt*powerC/Math.SQRT2)**2;
      const sweepBoundMm=dt*Math.sqrt(2*kineticBoundJ)*pairC*1000;
      const predictionMm=Math.max(baselineMm,sweepBoundMm);
      e.world.integrationParameters.normalizedPredictionDistance=predictionMm/e.world.integrationParameters.lengthUnit;
      before={time:e.interface.time(),dt,kineticUpperJ,kineticBoundJ,sweepBoundMm,predictionMm,poses:bodies.map(pose)};
      maxPredictionMm=Math.max(maxPredictionMm,predictionMm);
    },
    integrated(){
      const actualSweepsMm=bodies.map((o,i)=>{
        const now=pose(o),was=before.poses[i],a=was.q,b=now.q;
        const dot=Math.abs(a.x*b.x+a.y*b.y+a.z*b.z+a.w*b.w)
          /Math.hypot(a.x,a.y,a.z,a.w)/Math.hypot(b.x,b.y,b.z,b.w);
        return norm(now.com.map((v,j)=>v-was.com[j]))
          +2*coefficients[i].radiusFromComM*1000*Math.sqrt(Math.max(0,1-Math.min(1,dot)**2));
      });
      const actualPairSweepMm=Math.max(...actualSweepsMm.flatMap((a,i)=>actualSweepsMm.slice(i+1).map(b=>a+b)));
      const afterKineticUpperJ=kineticUpper(),contact=handleContact();
      last={time:before.time+before.dt,dt:before.dt,kineticUpperJ:before.kineticUpperJ,
        kineticBoundJ:before.kineticBoundJ,afterKineticUpperJ,sweepBoundMm:before.sweepBoundMm,
        predictionMm:before.predictionMm,actualSweepsMm,actualPairSweepMm,handleContact:contact};
      count++;maxActualPairSweepMm=Math.max(maxActualPairSweepMm,actualPairSweepMm);
      maxSweepExcessMm=Math.max(maxSweepExcessMm,actualPairSweepMm-before.sweepBoundMm);
      maxKineticExcessJ=Math.max(maxKineticExcessJ,afterKineticUpperJ-before.kineticBoundJ);
      samples.push(last);if(samples.length>32)samples.shift();
      if(contact.manifolds.some(m=>m.solverContacts.length)&&handleContactSamples.length<16)handleContactSamples.push(last);
    },
    diagnostics(){return {policy:'energy-surface-sweep-v001',assumption:'passive ideal fixed constraints and contacts; numerical sweep/energy audited separately',
      coefficients,powerC,pairC,baselineMm,count,maxPredictionMm,maxActualPairSweepMm,maxSweepExcessMm,maxKineticExcessJ,last,samples,handleContactSamples};}
  };
}
