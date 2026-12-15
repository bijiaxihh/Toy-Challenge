// Unverified first candidate; only public primitives. Initial wait exposes the
// natural free five-face start before moving the final cherries face.
const actions=[
 {action:'wait'},
 {action:'pick',piece:'D'},
 {action:'move',lift:60},
 {action:'rotate',yaw:-30},
 {action:'move',right:65,away:-55},
 {action:'move',lift:-22},
 {action:'release'},
 {action:'wait'}
];
export default {next(snapshot,context){return actions[context.step-1]??null;}};
