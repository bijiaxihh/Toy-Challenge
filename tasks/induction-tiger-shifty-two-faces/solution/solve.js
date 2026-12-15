// One native goal preview (all waits counted), then 16 ordinary panel taps.
// Coordinates are ordinary visible cell centers, not an internal move endpoint.
const W=1000,H=820;
const cell=(r,c)=>({action:'tap',x:(546+(c-1)*56+24)/W,y:(290+(r-1)*56+24)/H});
const moves=['Ed3','1r3','3l3','Ed3','3r1','Cu4','1l2','Ed4'];
function taps(a){const n=Number(a.slice(2)),d=a[1];if(/\d/.test(a[0])){const r=Number(a[0]),c=d==='r'?1:5;return[cell(r,c),cell(r,c+(d==='r'?n:-n))];}const c=a.charCodeAt(0)-64,r=d==='d'?1:5;return[cell(r,c),cell(r+(d==='d'?n:-n),c)];}
const plan=[{action:'button',button:'select_view',operation:'tap'},{action:'wait'},{action:'wait'},{action:'wait'},...moves.flatMap(taps)];
export default{next(snapshot,context){if(snapshot.phase!=='active')return null;return plan[context.step-1]??null;}};
