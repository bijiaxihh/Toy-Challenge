export default {next(s,c){
 const sideFirst=-s.gaps[0],sideSecond=-s.gaps[1];
 const actions=[
  {action:'look',azimuth:180,elevation:2,distance:560},
  {action:'grip',object:'side'},
  {action:'slide',millimetres:sideFirst},
  {action:'release'},
  {action:'grip',object:'front'},
  {action:'slide',millimetres:55},
  {action:'look',azimuth:-120,elevation:2,distance:520},
  {action:'release'},
  {action:'grip',object:'side'},
  {action:'slide',millimetres:sideSecond-sideFirst},
  {action:'release'},
  {action:'grip',object:'front'},
  {action:'slide',millimetres:105},
  {action:'release'},
  {action:'look',azimuth:22,elevation:34,distance:690},
  {action:'grip',object:'token'},
  {action:'move',up:140,right:-135,forward:50},
  {action:'release'}
 ];return actions[c.step-1]??null;
}};
