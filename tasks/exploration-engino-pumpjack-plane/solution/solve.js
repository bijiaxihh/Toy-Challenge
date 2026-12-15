export default {next(s){if(s.phase!=='active')return null;const sign=s.seed%2?1:-1;if(s.seed>2)return [{action:'look',azimuth:sign>0?145:35,elevation:18,distance:330},{action:'crank',degrees:360}][s.actionCount]||null;const actions=[
 // Keep the initial assembly visible, then demonstrate the contact-limited turn.
 // These are ordinary actions for a readable reference, not mandatory scoring steps.
 {action:'wait',seconds:1},
 {action:'crank',degrees:-90},{action:'crank',degrees:180},
 {action:'look',azimuth:sign>0?230:-50,elevation:25,distance:460},
 {action:'crank',degrees:-20},{action:'hold'},
 {action:'connector',joint:'lower',operation:'release'},
 {action:'connector',joint:'upper',operation:'release'},
 {action:'move',dz:sign*7},{action:'move',dy:110},
 {action:'move',dz:-sign*30},{action:'move',dy:-110},{action:'move',dz:sign*7},
 {action:'connector',joint:'upper',operation:'attach'},
 {action:'connector',joint:'lower',operation:'attach'},{action:'release'},
 {action:'look',azimuth:sign>0?145:35,elevation:18,distance:330},{action:'crank',degrees:360}];return actions[s.actionCount]||null;}};
