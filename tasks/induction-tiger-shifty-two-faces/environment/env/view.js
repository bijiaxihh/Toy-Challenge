export const W=1000,H=820;
export const GRID={x:546,y:290,pitch:56,size:48};
export const BUTTONS={on_mute:{x:546,y:617},select_view:{x:607,y:617},start:{x:668,y:617},see_thru:{x:729,y:617},scramble:{x:790,y:617}};
export const cellPoint=(row,column)=>({x:(GRID.x+column*GRID.pitch+GRID.size/2)/W,y:(GRID.y+row*GRID.pitch+GRID.size/2)/H});
export function createView(canvas,sim){
  const c=canvas.getContext('2d');
  function round(x,y,w,h,r,fill,stroke,lw=1){c.beginPath();c.roundRect(x,y,w,h,r);if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}}
  function poly(a,fill,stroke,lw=1){c.beginPath();a.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();if(fill){c.fillStyle=fill;c.fill();}if(stroke){c.strokeStyle=stroke;c.lineWidth=lw;c.stroke();}}
  function label(t,x,y,size,color='#aaa89c',weight='600',align='center'){c.font=`${weight} ${size}px Arial,sans-serif`;c.fillStyle=color;c.textAlign=align;c.textBaseline='middle';c.fillText(t,x,y);}
  const SEG=[[1,0,1.7,.22],[2.56,.15,.22,1.35],[2.56,1.7,.22,1.35],[1,3.03,1.7,.22],[.77,1.7,.22,1.35],[.77,.15,.22,1.35],[1,1.51,1.7,.22]];
  const DIGITS=[[0,1,2,3,4,5],[1,2],[0,1,6,4,3],[0,1,6,2,3],[5,6,1,2],[0,5,6,2,3],[0,5,6,4,2,3],[0,1,2],[0,1,2,3,4,5,6],[0,1,2,3,5,6]];
  function counter(number){
    round(567,229,135,42,4,'#969b78','#151c19',3);
    if(number===null)return;
    const text=String(Math.min(999,number)).padStart(3,' ');
    for(let i=0;i<3;i++)for(let k=0;k<7;k++){
      const v=SEG[k],on=text[i]!==' '&&DIGITS[Number(text[i])].includes(k);
      round(575+i*35+v[0]*10,233+v[1]*10,v[2]*10,v[3]*10,1,on?'#222b21':'#87906c');
    }
  }
  function render(){
    const bg=c.createLinearGradient(0,0,W,H);bg.addColorStop(0,'#d8d2c5');bg.addColorStop(1,'#bcb7a9');c.fillStyle=bg;c.fillRect(0,0,W,H);
    for(let y=20;y<H;y+=22){c.strokeStyle='#ffffff09';c.beginPath();c.moveTo(0,y);c.lineTo(W,y-30);c.stroke();}
    // Open protective cover, photographed separately beside the native device.
    c.save();c.translate(287,413);c.rotate(-.065);c.shadowColor='#0005';c.shadowBlur=20;c.shadowOffsetY=14;
    round(-139,-286,278,572,19,'#b20e31','#720c22',2);c.shadowBlur=0;c.shadowOffsetY=0;
    const red=c.createLinearGradient(-139,-286,139,286);red.addColorStop(0,'#ef2d50');red.addColorStop(.5,'#d21239');red.addColorStop(1,'#b50e2e');
    round(-136,-285,270,560,16,red,'#ff476966',2);
    label('SH-FTY',-3,-127,43,'#f5cf54','900');label('THE ELECTRONIC PUZZLE',-3,-96,13,'#171717','800');
    c.fillStyle='#eed348';c.fillRect(-119,239,205,2);label('TIGER',94,239,16,'#eac747','900');c.restore();
    c.save();c.shadowColor='#0007';c.shadowBlur=25;c.shadowOffsetY=17;round(514,67,316,702,21,'#111b19');c.restore();
    const body=c.createLinearGradient(515,67,830,769);body.addColorStop(0,'#3d4940');body.addColorStop(.47,'#212c25');body.addColorStop(1,'#101c16');
    round(514,62,316,695,20,body,'#101911',3);
    poly([[520,80],[822,80],[822,220],[520,160]],'#e62247','#8d162e',2);
    const cap=c.createLinearGradient(520,68,825,210);cap.addColorStop(0,'#f23f5c');cap.addColorStop(1,'#bd1336');poly([[524,70],[817,70],[823,216],[519,157]],cap);
    c.fillStyle='#c91a3b';c.beginPath();c.arc(780,108,20,0,Math.PI*2);c.fill();c.strokeStyle='#f4526b';c.lineWidth=2;c.stroke();
    c.strokeStyle='#61736555';c.lineWidth=2;c.beginPath();c.moveTo(523,174);c.lineTo(523,742);c.lineTo(817,742);c.stroke();
    const d=sim.display();counter(d.number);
    round(533,278,291,295,5,'#1b261e','#62705e',2);
    round(539,283,279,285,3,'#687059','#171f18',2);
    for(let row=0;row<5;row++)for(let col=0;col<5;col++){
      const x=GRID.x+col*GRID.pitch,y=GRID.y+row*GRID.pitch,i=row*5+col;
      const g=c.createLinearGradient(x,y,x+48,y+48);g.addColorStop(0,'#c8cead');g.addColorStop(.6,'#a4ae8e');g.addColorStop(1,'#7f8c6c');
      round(x,y,48,48,3,g,'#4f6049',1.3);
      round(x+6,y+6,36,36,2,d.cells===null?'#a7b18f':d.cells[i]?'#202a1d':'#e1e5cd','#526047',.7);
      c.fillStyle='#ffffff17';c.fillRect(x+7,y+7,34,3);
    }
    c.strokeStyle='#a52e35';c.lineWidth=1;c.beginPath();c.moveTo(535,584);c.lineTo(819,584);c.stroke();
    const names={on_mute:['ON','MUTE'],select_view:['SELECT','VIEW'],start:['START'],see_thru:['SEE','THRU'],scramble:['SCRAMBLE']};
    for(const[name,p]of Object.entries(BUTTONS)){
      const held=sim.s.held[name];
      c.save();c.shadowColor='#0008';c.shadowBlur=held?1:4;c.shadowOffsetY=held?1:4;
      const g=c.createRadialGradient(p.x-5,p.y-8,1,p.x,p.y,24);g.addColorStop(0,held?'#293329':'#607161');g.addColorStop(1,'#111e16');c.fillStyle=g;c.beginPath();c.ellipse(p.x,p.y+(held?2:0),22,18,0,0,Math.PI*2);c.fill();c.restore();
      c.strokeStyle=held?'#314734':'#617461';c.lineWidth=1;c.beginPath();c.ellipse(p.x,p.y+(held?2:0),22,18,0,0,Math.PI*2);c.stroke();
      names[name].forEach((line,i)=>label(line,p.x,591-10*(names[name].length-1)+i*10,line.length>6?8.5:9.2,'#bcbc9a','700'));
    }
    round(536,655,272,80,6,'#1b2a20','#0c160e',2);
    for(let k=0;k<5;k++)round(549+k*8,675,3,38,1,'#111d14');
    c.strokeStyle='#4a5c47';c.beginPath();c.moveTo(533,746);c.lineTo(816,746);c.stroke();
  }
  function hit(x,y){x*=W;y*=H;
    for(let row=0;row<5;row++)for(let column=0;column<5;column++)if(x>=GRID.x+column*GRID.pitch&&x<=GRID.x+column*GRID.pitch+GRID.size&&y>=GRID.y+row*GRID.pitch&&y<=GRID.y+row*GRID.pitch+GRID.size)return{kind:'cell',row,column};
    for(const[name,p]of Object.entries(BUTTONS))if(((x-p.x)/25)**2+((y-p.y)/23)**2<=1)return{kind:'button',name};return null;
  }
  return{render,hit};
}
