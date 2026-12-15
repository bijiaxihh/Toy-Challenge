// Known-state executable reference, not an image-only agent or blind baseline.
// The rear/side look exposes the actual return port before green is placed.
function actions(seed){const bend=seed%2===0;return [
 {action:'pick',piece:'green'},
 {action:'look',azimuth:bend?150:-75,elevation:bend?30:25},
 {action:'turn',axis:'x',turns:1},
 ...(bend?[{action:'turn',axis:'y',turns:-1}]:[]),
 {action:'place',column:bend?0:1,row:bend?1:0},
 {action:'look',azimuth:0,elevation:33},
 {action:'pick',piece:'purple'},
 {action:'look',azimuth:80,elevation:23},
 {action:'turn',axis:'y',turns:-1},
 {action:'place',column:3,row:bend?2:1},
 {action:'look',azimuth:0,elevation:33},
 {action:'launch'}
];}
// Full ball travel after the final launch belongs to shared passive settlement.
export default {next(s){return s.phase==='active'?(actions(s.seed)[s.steps]??null):null;}};
