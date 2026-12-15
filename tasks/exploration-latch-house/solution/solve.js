export default {next(s){if(s.phase!=='active')return null;const prep=s.seed%2?16:8,second=s.seed%2?4:-4;return [
 {action:'look',azimuth:176,elevation:0,distance:300,height:116},
 {action:'door',part:'side',degrees:80},
 {action:'slide',part:'blue',amount:20},
 {action:'slide',part:'bar',amount:prep},
 {action:'slide',part:'green',amount:-20},
 {action:'slide',part:'bar',amount:second-prep},
 {action:'slide',part:'green',amount:-20},
 {action:'slide',part:'bar',amount:-26-second},
 {action:'door',part:'main',degrees:100},
 {action:'look',azimuth:20,elevation:24,distance:440,height:53},
 {action:'grasp'},
 {action:'move',dy:20},
 {action:'move',dz:110},
 {action:'move',dx:120},
 {action:'release'},
 {action:'wait',seconds:1}
 ][s.actionCount]||null;}};
