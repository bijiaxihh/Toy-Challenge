import{createFlowTask,C,THREE}from './flow.js';
const ID='temporal-duration-hape-bead-flow';
export default{id:ID,canvas:[960,720],async create({canvas,seed}){
 const task=await createFlowTask(seed),renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});renderer.setSize(960,720);renderer.setPixelRatio(1);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.25;
 const {scene,camera}=task.view;
 function render(){task.view.sync();renderer.render(scene,camera);}
 render();return{submit:a=>task.submit(a),advance:dt=>task.advance(dt),busy:()=>task.busy(),time:()=>task.time,status:()=>({phase:task.phase,termination:task.termination}),
 observe:()=>({feedback:{},text:null}),snapshot:()=>task.snapshot(),render,
 controls:{hint:'Watch actual central bead flow · fixed 0.25 s · all native angles, waiting and preparation remain legal',buttons:[{label:'Wait 0.25 s',action:{noop:true}},{label:'Invert 180°',action:{action:'tilt',angle:180}},{label:'Tilt 120°',action:{action:'tilt',angle:120}},{label:'Horizontal 90°',action:{action:'tilt',angle:90}},{label:'Upright 0°',action:{action:'tilt',angle:0}},{label:'Reverse −180°',action:{action:'tilt',angle:-180}},{label:'Hold current angle',action:{action:'hold'}}],sliders:[{label:'Tube angle',min:-360,max:360,step:5,value:0,unit:'°',action:'tilt',field:'angle'}]},
 destroy(){renderer.dispose();task.destroy();}};
}};
