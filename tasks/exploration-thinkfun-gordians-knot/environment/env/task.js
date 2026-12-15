import base from './base-task.js';
const setup = await (await fetch(new URL('./setup-actions.json', import.meta.url))).json();
// Research candidate: a different, explicitly documented natural starting window.
// Construct it with the verified ordinary prefix; no body poses are overwritten.
export default {...base, async create({canvas,seed=1}) {
  const instance = await base.create({canvas,seed:1});
  await instance.render();
  for (const [index,action] of setup.entries()) {
    const result = await instance.submit(action);
    if (!result.accepted) throw Error(`Starting-window construction rejected action ${index+1}: ${result.error}`);
    for(let tick=0;tick<30000 && instance.busy() && instance.status().phase==='active';tick++) await instance.advance(.02);
    if(instance.busy() || instance.status().phase!=='active') throw Error('Starting-window construction did not finish normally');
    await instance.render();
  }
  const e=globalThis.gordian.e, prior=e.diagnostics;
  e.diagnostics=()=>({...prior(),requestedSeed:seed,startingWindow:'after verified reference action15 / Red withdrawn',constructionActions:15,condition:'single development condition; source preparation is not a measured player action'});
  return instance;
}};
