const actions = await (await fetch(new URL('./actions.json', import.meta.url))).json();
export default {next(snapshot, context) { const a=actions[context.step-1];if(a?.action==='pick'){const p=snapshot.objects.tweezers.pixel;return {action:'pick',x:p.x/960,y:p.y/720};}return a??null;}};
