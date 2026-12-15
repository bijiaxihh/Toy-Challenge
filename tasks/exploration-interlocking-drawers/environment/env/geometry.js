// Millimetres. Rendered boxes and contact boxes share this source.
export const add=(a,b)=>a.map((v,i)=>v+b[i]);
export const box=(id,c,s,color)=>({id,c,s,color});
export const overlap=(a,b,e=1e-7)=>a.c.every((v,i)=>Math.abs(v-b.c[i])<(a.s[i]+b.s[i])/2-e);
export function geometry(seed,q=20,s=0){
 const fixed=[],front=[],side=[];const B=(list,id,c,size,color)=>list.push(box(id,c,size,color));
 const wood='#d8b889',edge='#b88c55',red='#c74435',blue='#328aac',metal='#b2afa0';
 B(fixed,'base',[0,0,0],[220,10,220],wood);
 B(fixed,'left-upper-front',[-106,68,19],[8,46,182],wood);
 B(fixed,'left-upper-back',[-106,68,-99],[8,46,22],wood);
 B(fixed,'left-runner-above',[-106,80,-80],[8,28,16],wood);
 B(fixed,'left-runner-below',[-106,49,-80],[8,8,16],wood);
 B(fixed,'right-rear',[106,50,-98],[8,90,24],wood);
 B(fixed,'right-front',[106,50,94],[8,90,28],wood);
 B(fixed,'right-header',[106,92,0],[8,8,160],wood);
 B(fixed,'rear-header',[0,70,-106],[216,50,8],wood);
 B(fixed,'front-lower-left',[-60,21,106],[96,32,8],wood);
 B(fixed,'front-lower-right',[60,21,106],[96,32,8],wood);
 B(fixed,'front-tail-slot',[0,18,106],[24,26,8],wood);
 B(fixed,'front-header',[0,91,106],[216,8,8],wood);
 for(const x of [-106,106])for(const z of [-106,106])B(fixed,'corner',[x,25,z],[8,40,8],edge);
 // Real openings in the top panel retain the sorting-box affordance.
 const xs=[-110,-80,-55,45,70,110],zs=[-110,-65,-40,40,65,110];
 for(let i=0;i<5;i++)for(let j=0;j<5;j++)if(!((i===1&&j===1)||(i===3&&j===1)||(i===1&&j===3)))B(fixed,'top',[(xs[i]+xs[i+1])/2,99,(zs[j]+zs[j+1])/2],[xs[i+1]-xs[i],8,zs[j+1]-zs[j]],wood);
 // Captive prismatic runners. End faces define q=0..180 and s=-40..40.
 B(fixed,'front-back-stop',[0,19,-98],[20,28,4],edge);
 B(fixed,'front-out-stop',[0,19,98],[20,28,4],edge);
 for(const x of [-47,47])B(fixed,'front-guide',[x,49,0],[4,8,192],edge);
 B(fixed,'side-in-stop',[-143,60,-80],[6,12,12],edge);
 B(fixed,'side-out-stop',[188,60,-80],[6,12,12],edge);
 B(fixed,'side-guide',[23,52,-80],[336,4,14],edge);
 B(fixed,'side-guide-cap',[23,68,-80],[336,4,14],edge);
 const F=(id,c,size,color)=>B(front,id,add(c,[0,0,q]),size,color);
 F('front-floor',[0,52,25],[84,6,150],wood);
 F('front-left',[-40,65,25],[4,20,150],wood); F('front-right',[40,65,25],[4,20,150],wood);
 F('front-back',[0,65,-48],[84,20,4],wood);
 F('front-face',[0,70,103],[92,34,6],red);
 F('front-knob',[0,73,113],[18,18,14],wood);
 for(const x of [-43,43])F('front-runner',[x,49,25],[4,6,150],edge);
 F('front-tail-riser',[0,44,-20],[12,16,20],edge);
 F('front-tail',[0,36,-46],[12,6,96],edge);
 F('front-follower',[0,25,-90],[12,24,12],'#686b68');
 const S=(id,c,size,color)=>B(side,id,add(c,[s,0,0]),size,color);
 S('side-floor',[115,61,0],[60,6,134],wood);
 S('side-back',[87,75,0],[4,22,134],wood);
 for(const z of [-65,65])S('side-wall',[115,75,z],[60,22,4],wood);
 S('side-face',[148,67,0],[6,60,140],blue);
 S('side-knob',[160,67,0],[18,18,18],wood);
 S('side-runner',[22.5,60,-80],[245,8,8],edge);
 S('side-runner-join',[118,60,-72],[12,8,14],edge);
 const gaps=seed%2?[30,-30]:[-30,30];
 for(const [i,z]of[-40,25].entries()){
  const g=gaps[i],left=-82,right=105,h=15,railColor=i===0?'#a9b4bd':'#bf9454';
  S('crossrail-'+i+'-bridge',[(left+right)/2,9,z],[right-left,6,12],railColor);
  S('crossrail-'+i+'-left',[(left+g-h)/2,23,z],[g-h-left,20,12],railColor);
  S('crossrail-'+i+'-right',[(g+h+right)/2,23,z],[right-g-h,20,12],railColor);
  S('crossrail-post-'+i,[100,44,z],[8,22,12],edge);
 }
 // A real stiffening shoulder makes the lateral clearance depend on front travel.
 S('crossrail-shoulder',[0,23,22.5],[12,20,35],'#bf9454');
 // External receptacle; these solids also catch released tokens.
 B(fixed,'cup-floor',[-135,9,205],[72,6,72],blue);
 B(fixed,'cup-left',[-169,20,205],[4,16,72],blue);
 B(fixed,'cup-right',[-101,20,205],[4,16,72],blue);
 B(fixed,'cup-front',[-135,20,239],[64,16,4],blue);
 B(fixed,'cup-back',[-135,20,171],[64,16,4],blue);
 return {fixed,front,side,gaps};
}
export function drawerContact(seed,q,s,which){const g=geometry(seed,q,s),a=g[which],b=[...g.fixed,...g[which==='front'?'side':'front']];for(const aa of a)for(const bb of b)if(overlap(aa,bb))return {a:aa.id,b:bb.id};return null;}
export function sweepDrawer(seed,q,s,which,delta){const n=Math.max(1,Math.ceil(Math.abs(delta)/.2));let hit=null;for(let i=0;i<n;i++){const qq=q+(which==='front'?delta/n:0),ss=s+(which==='side'?delta/n:0);hit=drawerContact(seed,qq,ss,which);if(hit)break;q=qq;s=ss;}return {q,s,hit};}
