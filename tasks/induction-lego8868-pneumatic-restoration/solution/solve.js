export default {
  next(snapshot, context) {
    const plan = [
      { action: 'look', view: 'front' },
      ['pull', 4, 'right'],
      { action: 'move', right: .015, hand: 'right' },
      ['pull', 5, 'left'],
      { action: 'move', right: -.015, hand: 'left' },
      ['plug', 5, 'right'],
      ['plug', 4, 'left'],
      { action: 'look', view: 'rear' },
      ['pull', 6, 'right'],
      { action: 'look', view: 'rear', azimuth: 90, elevation: 20 },
      ['pull', 7, 'left'],
      ['plug', 7, 'right'],
      { action: 'look', view: 'rear' },
      ['plug', 6, 'left'],
      { action: 'motor', on: true },
      { action: 'look', view: 'overview' },
    ];
    const step = plan[context.step - 1];
    if (!step) return null;
    if (!Array.isArray(step)) return step;
    const [action, index, hand] = step;
    const { x, y } = snapshot.objects.ports[index];
    return { action, x, y, hand };
  },
};
