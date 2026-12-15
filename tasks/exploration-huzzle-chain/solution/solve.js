const actions = await (await fetch(new URL('./actions.json', import.meta.url))).json();
export default { async next(snapshot, context) {
  const action = actions[context.step - 1];
  return action ? {...action} : null;
}};
