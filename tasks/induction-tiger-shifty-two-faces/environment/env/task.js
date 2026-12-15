import {createMechanics} from './mechanics.js';
import {createView,W,H} from './view.js';
export default{id:'induction-tiger-shifty-two-faces',canvas:[W,H],create({canvas,seed=1}){
  let audio=null;
  function beep(kind){if(kind!=='success'||typeof AudioContext==='undefined')return;
    try{audio??=new AudioContext();const osc=audio.createOscillator(),gain=audio.createGain();osc.frequency.value=740;gain.gain.setValueAtTime(.02,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.15);osc.connect(gain).connect(audio.destination);osc.start();osc.stop(audio.currentTime+.16);}catch{}
  }
  const sim=createMechanics(seed,beep),view=createView(canvas,sim);let pointer=null;
  function submit(a){
    if(a.action==='tap'){
      if(sim.s.phase!=='active')return{accepted:false};
      const h=view.hit(a.x,a.y);if(!h)return{accepted:false};
      return h.kind==='cell'?sim.cell(h.row,h.column):sim.button(h.name,'tap');
    }
    return sim.submit(a);
  }
  const b=(button,operation='tap')=>({action:'button',button,operation});
  return{submit,advance:dt=>sim.advance(dt),busy:()=>sim.busy(),time:()=>sim.s.time,observe:()=>({feedback:{},text:null}),status:()=>({phase:sim.s.phase,termination:sim.s.phase==='success'?'success':null}),snapshot:()=>sim.snapshot(),render:()=>view.render(),destroy:()=>{if(audio)audio.close();},
    controls:{hint:'Click a grid square and then its row or column destination. SELECT / VIEW previews both targets. Use the hold/release buttons below for SEE THRU, puzzle selection, and SCRAMBLE.',buttons:[
      {label:'SELECT / VIEW',action:b('select_view')},{label:'Hold SELECT',action:b('select_view','hold')},{label:'Release SELECT',action:b('select_view','release')},
      {label:'START',action:b('start')},{label:'Hold SEE THRU',action:b('see_thru','hold')},{label:'Release SEE THRU',action:b('see_thru','release')},
      {label:'Hold SCRAMBLE',action:b('scramble','hold')},{label:'Release SCRAMBLE',action:b('scramble','release')},{label:'ON / MUTE',action:b('on_mute')},
    ]},
    gesture(e){
      if(e.type==='pick'){const hit=view.hit(e.x,e.y);if(!hit)return null;pointer={x:e.x,y:e.y,hit};return[];}
      if(e.type==='release'&&pointer){const p=pointer;pointer=null;return{action:'tap',x:p.x,y:p.y};}
      return null;
    }
  };
}};
