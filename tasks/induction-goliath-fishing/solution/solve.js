const actions = await (await fetch(new URL('./actions.json', import.meta.url))).json();
export default {next(snapshot, context) {return actions[context.step - 1] ?? null;}};
