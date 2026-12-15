import {PATTERNS} from './patterns.js';

export const START_BOARD=Object.freeze([...Array(25).fill(0),...Array(25).fill(1)]);
export const GOAL=Object.freeze([...PATTERNS[20].front,...PATTERNS[20].back]);
const NAMES=['on_mute','select_view','start','see_thru','scramble'];
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>v===b[i]);

// Physical screen coordinates use the front plane. Back is viewed through it,
// so its order along each circulation loop is opposite the front order.
export function shiftBoard(board,row,column,delta){
  const path=row!==null?[...Array(5)].map((_,c)=>row*5+c).concat([...Array(5)].map((_,c)=>25+row*5+4-c))
    :[...Array(5)].map((_,r)=>r*5+column).concat([...Array(5)].map((_,r)=>25+(4-r)*5+column));
  const out=[...board];for(let k=0;k<10;k++)out[path[k]]=board[path[((k-delta)%10+10)%10]];return out;
}

export function createMechanics(seed=1,onSound=()=>{}){
  const s={time:0,phase:'active',board:[...START_BOARD],puzzle:21,mode:'builtin',selected:null,selectedAt:0,
    held:Object.fromEntries(NAMES.map(n=>[n,false])),tapUntil:{},previewStart:null,previewOrigin:null,
    best:Array(25).fill(0),moves:0,muted:false,asleep:false,lastInput:0,scrambleNext:null,
    rng:(Number(seed)>>>0)||1,lastNativeWin:null,nativeWinLog:[],moveLog:[],buttonLog:[]};
  const sound=kind=>{if(!s.muted)onSound(kind);};
  function rand(){s.rng=(Math.imul(s.rng,1664525)+1013904223)>>>0;return s.rng/4294967296;}
  function preview(){s.previewStart=s.time;s.previewOrigin=s.mode==='builtin'?s.puzzle:0;s.selected=null;}
  function stopPreview(){s.previewStart=null;s.previewOrigin=null;}
  function restart(){s.board=[...START_BOARD];s.moves=0;s.selected=null;s.lastNativeWin=null;stopPreview();}
  function check(){
    // The task is the specified pair of real target patterns, never a displayed
    // target preview, a native easier-game win, a score, or a recipe predicate.
    if(same(s.board,GOAL)){s.phase='success';sound('success');}
    const target=s.mode==='scramble'?{front:START_BOARD.slice(0,25),back:START_BOARD.slice(25)}:PATTERNS[s.puzzle-1];
    const win=same(s.board.slice(0,25),target.front)&&(!target.back||same(s.board.slice(25),target.back));
    if(win&&s.moves>0){
      if(s.mode==='builtin'){const i=s.puzzle-1;s.best[i]=s.best[i]?Math.min(s.best[i],s.moves):s.moves;}
      s.lastNativeWin={time:s.time,puzzle:s.mode==='builtin'?s.puzzle:0,moves:s.moves};s.nativeWinLog.push({...s.lastNativeWin});sound('success');
    }
  }
  function applyMove(row,column,delta,origin='player'){
    const before=[...s.board];s.board=shiftBoard(s.board,row,column,delta);s.moves++;
    s.moveLog.push({time:s.time,row,column,delta,origin,before,after:[...s.board]});s.lastNativeWin=null;check();
  }
  function up(name){
    s.held[name]=false;delete s.tapUntil[name];
    if(name==='scramble'){s.scrambleNext=null;s.moves=0;s.lastNativeWin=null;}
  }
  function down(name){
    if(s.held[name])return;
    s.held[name]=true;
    if(s.asleep){if(name==='on_mute'){s.asleep=false;s.lastInput=s.time;}return;}
    if(name==='on_mute'){s.muted=!s.muted;return;}
    if(name==='start'){restart();return;}
    if(name==='select_view'){preview();return;}
    if(name==='scramble'){
      s.mode='scramble';s.selected=null;stopPreview();s.scrambleNext=s.time;
    }
  }
  function button(name,operation){
    if(!NAMES.includes(name)||!['tap','hold','release'].includes(operation))return{accepted:false};
    s.lastInput=s.time;s.buttonLog.push({time:s.time,name,operation});
    if(operation==='release')up(name);
    else {down(name);if(operation==='tap')s.tapUntil[name]=s.time+.10;}
    return{accepted:true};
  }
  function cell(row,column){
    s.lastInput=s.time;
    if(s.asleep)return{accepted:false};
    if(s.held.select_view){s.puzzle=row*5+column+1;s.mode='builtin';s.selected=null;preview();return{accepted:true};}
    if(s.held.scramble)return{accepted:false};
    stopPreview();
    if(s.selected===null){s.selected={row,column};s.selectedAt=s.time;return{accepted:true};}
    const from=s.selected;
    if(from.row===row&&from.column===column){s.selected=null;return{accepted:true};}
    if(from.row!==row&&from.column!==column){s.selected={row,column};s.selectedAt=s.time;return{accepted:true};}
    s.selected=null;
    if(from.row===row)applyMove(row,null,column-from.column);else applyMove(null,column,row-from.row);
    return{accepted:true};
  }
  function advance(dt){
    if(!Number.isFinite(dt)||dt<0)return;
    const end=s.time+dt;
    // Reconstruct only device UI timing. Native transformations themselves are
    // discrete. Events at observation boundaries use an explicit epsilon.
    while(s.time<end-1e-10){
      let next=Math.min(end,s.time+.01);
      for(const deadline of Object.values(s.tapUntil))if(deadline>s.time+1e-10)next=Math.min(next,deadline);
      if(s.held.scramble&&s.scrambleNext!==null&&s.scrambleNext>s.time+1e-10)next=Math.min(next,s.scrambleNext);
      s.time=next;
      for(const[name,deadline]of Object.entries(s.tapUntil))if(s.time+1e-9>=deadline)up(name);
      if(!s.asleep&&s.held.scramble&&s.scrambleNext!==null&&s.time+1e-9>=s.scrambleNext){
        const lane=Math.floor(rand()*10),delta=(rand()<.5?-1:1)*(1+Math.floor(rand()*4));
        applyMove(lane<5?lane:null,lane<5?null:lane-5,delta,'scrambler');s.scrambleNext+=.25;
      }
      if(!s.asleep&&s.time-s.lastInput>=180-1e-9&&!Object.values(s.held).some(Boolean)){
        s.asleep=true;s.selected=null;stopPreview();
      }
      if(s.previewStart!==null){const duration=s.mode==='builtin'&&s.puzzle<=10?.5:1;
        if(s.time-s.previewStart>=duration-1e-9)stopPreview();
      }
    }
  }
  function display(){
    if(s.asleep)return{cells:null,number:null,side:null,kind:'sleep',selected:null};
    if(s.previewStart!==null){
      const target=s.mode==='scramble'?{front:START_BOARD.slice(0,25),back:START_BOARD.slice(25)}:PATTERNS[s.puzzle-1];
      const back=s.time-s.previewStart>=.5-1e-9&&target.back!==null;
      return{cells:[...(back?target.back:target.front)],number:s.mode==='builtin'?s.best[s.puzzle-1]:0,side:back?'back':'front',kind:'goal',selected:null};
    }
    const back=s.held.see_thru;
    const cells=s.board.slice(back?25:0,back?50:25);
    let selected=null;
    if(s.selected){selected=s.selected.row*5+s.selected.column;
      if(Math.floor((s.time-s.selectedAt+1e-8)/.25)%2===1)cells[selected]=1-cells[selected];
    }
    return{cells,number:s.moves,side:back?'back':'front',kind:'current',selected};
  }
  return{s,button,cell,advance,display,busy:()=>false,
    submit(a){if(s.phase!=='active')return{accepted:false};
      if(a.action==='button')return button(a.button,a.operation);
      if(a.action==='wait')return{accepted:true};return{accepted:false};},
    snapshot(){return JSON.parse(JSON.stringify({...s,display:display(),taskGoal:[...GOAL]}));}
  };
}
