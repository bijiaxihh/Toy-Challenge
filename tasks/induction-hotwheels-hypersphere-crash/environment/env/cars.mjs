// Two research-adapted compatible car constructions, not measured Mattel data.
// Shared tyre radius/axle span fit the existing guide. Wider soft tyres and the
// taller cabin visibly distinguish type B; paint never determines mechanics.
export const CAR_TYPES={
 coupe:{massKg:.032,wheelMassKg:.001,wheelRadius:7,wheelWidth:5,wheelbase:38,wheelTrack:30,rollingCoeff:.004,gripHeight:30,bodyCenter:13,bodyHalf:[30,13,17.65],boxes:[{size:[58,12,27],pos:[0,10,0],color:'body'},{size:[25,10,22],pos:[-3,20,0],color:'body'},{size:[17,8,23],pos:[2,21,0],color:'#153447'},{size:[6,3,20],pos:[27,10,0],color:'#dcebdc'},{size:[7,4,20],pos:[-26,9,0],color:'#333b43'}]},
 van:{massKg:.046,wheelMassKg:.002,wheelRadius:7,wheelWidth:7,wheelbase:38,wheelTrack:30,rollingCoeff:.010,gripHeight:36,bodyCenter:16.5,bodyHalf:[32,16.5,18.65],boxes:[{size:[62,12,29],pos:[0,10,0],color:'body'},{size:[33,16,23],pos:[-5,24,0],color:'body'},{size:[17,10,23],pos:[4,27,0],color:'#153447'},{size:[6,3,22],pos:[29,10,0],color:'#dcebdc'},{size:[7,4,22],pos:[-28,9,0],color:'#333b43'}]}
};
for(const c of Object.values(CAR_TYPES)){
 // Four equivalent solid wheel inertias about their rolling axles. Decorative
 // hubs are included in the equivalent wheel assembly, not added a second time.
 c.wheelInertiaKgMm2=.5*c.wheelMassKg*c.wheelRadius**2;
 c.effectiveMassKg=c.massKg+4*c.wheelInertiaKgMm2/c.wheelRadius**2;
}
export const DEFAULT_TYPES=['coupe','van','coupe','van','coupe'];
export const spec=type=>CAR_TYPES[type??'coupe'];
