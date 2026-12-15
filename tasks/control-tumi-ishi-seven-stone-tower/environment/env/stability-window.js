// Natural stability over every physics sample in a full 0.6 second window.
// Scales are fixed from the original speed limits times that observation period.
export class StabilityWindow {
  constructor(ids,{duration=.6,translation=1.8,rotation=.072}={}) {
    this.ids=ids;this.duration=duration;this.translation=translation;this.rotation=rotation;
    this.clear();
  }
  clear() {
    this.key=null;this.sequence=0;this.samples=[];this.start=0;this.previous=[];
    this.queues=Array.from({length:this.ids.length*7},()=>({min:[],max:[],lo:0,hi:0}));
    this.result={ready:false,duration:0,samples:0,ranges:[]};
  }
  push(time,key,poses) {
    if(!key){this.clear();return this.result;}
    if(this.key!==key){this.clear();this.key=key;}
    const values=[];
    for(let i=0;i<poses.length;i++){
      const p=poses[i].position,q=poses[i].quaternion.slice(),length=Math.hypot(...q);
      if(!Number.isFinite(length)||length<1e-12||p.some(x=>!Number.isFinite(x))){this.clear();return this.result;}
      for(let j=0;j<4;j++)q[j]/=length;
      if(this.previous[i]&&q.reduce((s,x,j)=>s+x*this.previous[i][j],0)<0)for(let j=0;j<4;j++)q[j]=-q[j];
      this.previous[i]=q;values.push(...p,...q);
    }
    const sequence=++this.sequence;this.samples.push({time,sequence});
    const cutoff=time-this.duration;
    // Keep the sample on/before the left boundary, including a straddling
    // substep; never shorten the physical observation window by rounding.
    while(this.start<this.samples.length-1&&this.samples[this.start+1].time<=cutoff+1e-9)this.start++;
    const first=this.samples[this.start];
    for(let i=0;i<values.length;i++){
      const q=this.queues[i],value=values[i];
      while(q.min.length>q.lo&&q.min.at(-1).value>=value)q.min.pop();
      while(q.max.length>q.hi&&q.max.at(-1).value<=value)q.max.pop();
      q.min.push({sequence,value});q.max.push({sequence,value});
      while(q.min[q.lo].sequence<first.sequence)q.lo++;
      while(q.max[q.hi].sequence<first.sequence)q.hi++;
      if(q.lo>2048){q.min=q.min.slice(q.lo);q.lo=0;}
      if(q.hi>2048){q.max=q.max.slice(q.hi);q.hi=0;}
    }
    if(this.start>2048){this.samples=this.samples.slice(this.start);this.start=0;}
    const spread=i=>this.queues[i].max[this.queues[i].hi].value-this.queues[i].min[this.queues[i].lo].value;
    const ranges=this.ids.map((id,i)=>{
      const at=i*7,positionRange=Math.hypot(...[0,1,2].map(j=>spread(at+j)));
      // Same-hemisphere unit-quaternion chord: theta = 4 asin(chord/2).
      // The component box bounds all pairwise chords, including excursion/return.
      const chordBound=Math.hypot(...[3,4,5,6].map(j=>spread(at+j)));
      return {id,positionRangeMm:positionRange,rotationRangeBoundRad:4*Math.asin(Math.min(1,chordBound/2))};
    });
    const elapsed=time-first.time;
    this.result={ready:elapsed>=this.duration-1e-8&&ranges.every(r=>r.positionRangeMm<=this.translation&&r.rotationRangeBoundRad<=this.rotation),duration:elapsed,samples:this.samples.length-this.start,ranges};
    return this.result;
  }
}
