import apparatus from './apparatus.js';
const ID='temporal-timing-fatbrain-swingin-shoes-standard-toss';
const SWING_SECONDS=.25;
export default {
 id:ID,canvas:apparatus.canvas,
 async create(options){
  const toy=await apparatus.create(options);
  toy.advance(.25);toy.advance(.25);
  const origin=toy.time(),episodeTime=()=>toy.time()-origin;
  let releaseAt=null,loadStage=null,stageAt=null,tosses=0,loaded=false,gripOffset=[0,0,0];
  const events=[];
  function command(a){const result=toy.submit(a);if(!result.accepted)throw Error('Standard gesture: '+result.error);return result;}
  function submit(a){
   if(['look','front'].includes(a.action))return toy.submit(a);
   if(a.action==='load'){
    if(tosses!==1||loaded||loadStage||releaseAt!==null)return {accepted:false,error:'Throw the first shoe before picking up the remaining shoe.'};
    const p=toy.snapshot().shoes['second-orange-shoe'].position;
    command({action:'move',x:p[0],y:Math.max(20,p[1]),z:p[2]});
    loadStage='reach';stageAt=episodeTime()+.75;events.push({type:'load-start',time:episodeTime()});
    return {accepted:true,error:null};
   }
   if(a.action!=='toss')return {accepted:false,error:'Use toss, load, wait or view controls.'};
   if(releaseAt!==null||loadStage||tosses>=2||tosses===1&&!loaded)return {accepted:false,error:'The throwing hand is not ready.'};
   command({action:'move',x:gripOffset[0],y:850+gripOffset[1],z:500+gripOffset[2]});
   releaseAt=episodeTime()+SWING_SECONDS;events.push({type:'toss-start',time:episodeTime(),shoe:tosses+1});
   return {accepted:true,error:null};
  }
  function event(){
   if(releaseAt!==null&&episodeTime()>=releaseAt-1e-9){command({action:'release'});releaseAt=null;tosses++;}
   if(stageAt!==null&&episodeTime()>=stageAt-1e-9){
    if(loadStage==='reach'){
     const s=toy.snapshot();gripOffset=s.hand.position.map((x,i)=>x-s.shoes['second-orange-shoe'].position[i]);
     command({action:'pick',id:'second-orange-shoe'});
     command({action:'move',x:gripOffset[0],y:500+gripOffset[1],z:1300+gripOffset[2]});
     command({action:'rotate',yaw:180});
     loadStage='ready';stageAt=episodeTime()+.75;
    }else{loadStage=null;stageAt=null;loaded=true;events.push({type:'load-ready',time:episodeTime()});}
   }
  }
  function advance(dt){
   let remaining=dt;
   while(remaining>1e-10){
    event();
    const boundary=Math.min(releaseAt??Infinity,stageAt??Infinity);
    const step=Math.min(remaining,Math.max(1/3840,boundary-episodeTime()));
    toy.advance(step);remaining-=step;event();
   }
  }
  return {...toy,submit,advance,time:episodeTime,busy:()=>releaseAt!==null||loadStage!==null||toy.busy(),
   observe:()=>({feedback:{},text:null}),
   snapshot:()=>({...toy.snapshot(),time:episodeTime(),apparatusTime:toy.time(),standardThrow:{tosses,releaseAt,loadStage,stageAt,loaded,events}}),
   controls:{hint:'Two standard throws. Load picks up the remaining shoe while the target keeps moving.',buttons:[
    {label:'Toss',key:' ',action:{action:'toss'}},{label:'Load next shoe',action:{action:'load'}},
    {label:'Wait 0.25 s',action:{noop:true}},{label:'Initial view',action:{action:'front'}}]}
  };
 }
};
