// SG437 front passages, with synchronized reverse explorers as a research adaptation.
// Directions remain in face A's physical frame when the board is flipped.
export const DIRECTIONS=['north','east','south','west'];
export const DELTAS=[[0,-1],[1,0],[0,1],[-1,0]];
export const SHAPES={
 A:{kind:'low',ports:[null,null,0,0],symbol:'○'},
 B:{kind:'low',ports:[0,null,null,0],symbol:'×'},
 C:{kind:'low',ports:[null,null,0,0],symbol:'△'},
 D:{kind:'high',ports:[null,1,1,null],symbol:'Ⅱ'},
 E:{kind:'high',ports:[1,1,null,null],symbol:'□'},
 F:{kind:'high',ports:[null,1,null,1],symbol:'+'},
 G:{kind:'stairs',ports:[null,0,null,1],symbol:'✳'},
 H:{kind:'stairs',ports:[null,0,null,1],symbol:'◇'},
};
export const BACK_SHAPES={
 A:{kind:'high',ports:[null,null,1,1],symbol:'○'},
 B:{kind:'low',ports:[0,null,null,0],symbol:'×'},
 C:{kind:'low',ports:[null,null,0,0],symbol:'△'},
 D:{kind:'low',ports:[null,0,0,null],symbol:'Ⅱ'},
 E:{kind:'high',ports:[1,1,null,null],symbol:'□'},
 F:{kind:'high',ports:[null,1,null,1],symbol:'+'},
 G:{kind:'stairs',ports:[null,1,null,0],symbol:'✳'},
 H:{kind:'stairs',ports:[null,0,null,1],symbol:'◇'},
};
export const LOW=.06,HIGH=.30,WALL=.55,CORE=.18;
export const GOALS=[{exit:{cell:0,direction:3,level:1}},{exit:{cell:0,direction:3,level:1}}];
export function shape(id,face=0){return (face?BACK_SHAPES:SHAPES)[id];}
export function adjacent(cell,d){const r=Math.floor(cell/3),c=cell%3,[dx,dz]=DELTAS[d];return r+dz>=0&&r+dz<3&&c+dx>=0&&c+dx<3?(r+dz)*3+c+dx:null;}
export function center(cell){return [cell%3-1,Math.floor(cell/3)-1];}
// Corner-to-opposite-corner arrangement, 17 toy actions from synchronous escape.
export function setup(seed=1){return {board:[...'EFCG.HDAB'],pawn:8};}
export function landing(id,face=0){
 const s=shape(id,face);
 if(s.kind==='stairs'){const [dx,dz]=DELTAS[s.ports.indexOf(0)];return [dx*.28,LOW,dz*.28];}
 return [0,s.kind==='high'?HIGH:LOW,0];
}
export function node(board,pawn,face=0){
 const sign=face?-1:1;
 if(pawn<0){const {cell,direction,level}=GOALS[face].exit,[x,z]=center(cell),[dx,dz]=DELTAS[direction];return [x+dx*.84,sign*(CORE+(level?HIGH:LOW)),z+dz*.84];}
 const [x,z]=center(pawn),[dx,y,dz]=landing(board[pawn],face);return [x+dx,sign*(CORE+y),z+dz];
}
export function walkOnFace(board,pawn,d,face=0){
 if(pawn<0||d<0||d>3)return null;
 const s=shape(board[pawn],face),port=s.ports[d];if(port===null)return null;
 const exit=GOALS[face].exit;
 if(pawn===exit.cell&&d===exit.direction&&port===exit.level)return -1;
 const next=adjacent(pawn,d);
 return next!==null&&board[next]!=='.'&&shape(board[next],face).ports[(d+2)%4]===port?next:null;
}
export function walkTarget(board,pawn,d){
 const a=walkOnFace(board,pawn,d,0),b=walkOnFace(board,pawn,d,1);
 return a!==null&&a===b?a:null;
}
export function canSlide(board,pawn){return pawn>=0&&[0,1].every(f=>shape(board[pawn],f).kind!=='high');}
export function legalTransitions(board,pawn){
 if(pawn<0)return [];
 const out=[];
 for(let d=0;d<4;d++){const next=walkTarget(board,pawn,d);if(next!==null)out.push({action:{action:'walk',direction:DIRECTIONS[d]},board,pawn:next});}
 if(canSlide(board,pawn)){
  const empty=board.indexOf('.');
  for(let d=0;d<4;d++){const from=adjacent(empty,d);if(from===null||from===pawn)continue;const b=board.slice();[b[empty],b[from]]=[b[from],b[empty]];out.push({action:{action:'slide',tile:board[from]},board:b,pawn});}
 }
 return out;
}
export function shortestRoute(board,pawn){
 if(pawn<0)return [];
 const key=(b,p)=>b.join('')+':'+p,start=key(board,pawn),queue=[{board,pawn,key:start}],previous=new Map([[start,null]]);
 for(let head=0;head<queue.length;head++){
  const state=queue[head];
  for(const next of legalTransitions(state.board,state.pawn)){
   const k=key(next.board,next.pawn);if(previous.has(k))continue;
   previous.set(k,{from:state.key,action:next.action});
   if(next.pawn<0){const actions=[];for(let at=k;previous.get(at);at=previous.get(at).from)actions.push(previous.get(at).action);return actions.reverse();}
   queue.push({...next,key:k});
  }
 }
 return null;
}
