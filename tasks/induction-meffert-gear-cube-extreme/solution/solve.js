const actions=[{action:'camera',azimuth:180,elevation:35},{action:'camera',azimuth:35,elevation:30},{action:'turn',face:'right',degrees:180},{action:'turn',face:'right',degrees:-180}];
for(const[face,degrees]of[['upper',-90],['right',-180],['upper',-90],['right',-180],['upper',-90],['right',180],['upper',-90],['right',-180],['upper',-90],['right',-180],['upper',-90],['right',-180]])actions.push({action:'turn',face,degrees});
export default{next(snapshot,context){if(snapshot.phase!=='active')return null;return actions[context.step-1]??null;}};
