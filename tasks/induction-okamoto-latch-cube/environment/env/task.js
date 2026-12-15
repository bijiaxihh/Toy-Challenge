import {createView} from './view.js';

const ID = 'induction-okamoto-latch-cube';
const W = 1120, H = 900;
const angles = new Set([-270, -180, -90, 90, 180, 270]);

export default {
  id: ID,
  canvas: [W, H],
  create({seed, canvas}) {
    const view = createView(canvas);
    let time = 0, waitRemaining = 0;
    const reject = error => ({accepted: false, error});
    const finite = v => typeof v === 'number' && Number.isFinite(v);
    return {
      submit(action) {
        if (view.busy() || waitRemaining > 1e-9) return reject('busy');
        if (action.action === 'turn') {
          if (!finite(action.x) || !finite(action.y) || action.x < 0 || action.x > 1 || action.y < 0 || action.y > 1 || !angles.has(action.degrees)) return reject('Invalid turn');
          const result = view.pointTurn(action.x * W, action.y * H, action.degrees / 90);
          return result.accepted ? {accepted: true, error: null} : reject('Select an aligned visible face');
        }
        if (action.action === 'look') {
          if (!finite(action.horizontal) || !finite(action.vertical) || Math.abs(action.horizontal) > 360 || Math.abs(action.vertical) > 180) return reject('Invalid viewpoint change');
          const result = view.look(action.horizontal, action.vertical);
          return result.accepted ? {accepted: true, error: null} : reject('busy');
        }
        if (action.action === 'wait') {
          waitRemaining = 0.25;
          return {accepted: true, error: null};
        }
        return reject('Unknown action');
      },
      advance(dt) {
        if (!finite(dt) || dt < 0) throw new Error('Invalid simulation interval');
        time += dt;
        waitRemaining = Math.max(0, waitRemaining - dt);
        view.advance(dt);
      },
      busy: () => view.busy() || waitRemaining > 1e-9,
      time: () => time,
      observe: () => ({feedback: {}, text: null}),
      status: () => ({phase: view.solved() ? 'success' : 'active', termination: view.solved() ? 'success' : null}),
      snapshot: () => ({seed, time, waitRemaining, ...view.snapshot()}),
      render: () => view.render(),
      destroy: () => view.destroy(),
      gesture(event) {
        if (event.type === 'pick') return {action: 'turn', x: event.x, y: event.y, degrees: 90};
        if (event.type === 'orbit') return {action: 'look', horizontal: -event.dx * 360, vertical: event.dy * 180};
        return null;
      },
      controls: {
        hint: 'Click a visible face for a clockwise quarter turn. Use the action panel for other angles and directions. Right-drag to change viewpoint.',
        buttons: [
          {label: 'Look higher', action: {action: 'look', horizontal: 0, vertical: 32}},
          {label: 'Look lower', action: {action: 'look', horizontal: 0, vertical: -32}},
          {label: 'Look around', action: {action: 'look', horizontal: 90, vertical: 0}}
        ]
      }
    };
  }
};
