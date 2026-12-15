import {createAtomic} from './atomic-adapter.js';

const ID = 'induction-rubiks-master-magic-two-leg';
export default {
  id: ID,
  canvas: [960, 720],
  create({canvas, seed = 1}) {
    const engine = createAtomic({canvas, seed});
    let waitRemaining = 0;
    return {
      submit(action) {
        if (waitRemaining > 1e-9) return {accepted: false, error: 'The manipulation is still moving.'};
        if (action.action === 'wait') {
          if (engine.busy()) return {accepted: false, error: 'The manipulation is still moving.'};
          waitRemaining = .25;
          return {accepted: true};
        }
        return engine.submit(action);
      },
      advance(dt) {
        if (!Number.isFinite(dt) || dt < 0) throw Error('Invalid simulation interval');
        waitRemaining = Math.max(0, waitRemaining - dt);
        engine.advance(dt);
      },
      busy: () => waitRemaining > 1e-9 || engine.busy(),
      time: () => engine.time(),
      observe: () => ({feedback: {}, text: null}),
      status: () => engine.status(),
      snapshot: () => ({...engine.snapshot(), waitRemaining}),
      render: () => engine.render(),
      destroy: () => engine.destroy(),
      gesture(event) {
        if (event.type === 'orbit') return {action: 'look', horizontal: event.dx * 180, vertical: event.dy * 120};
        if (event.type === 'zoom') return {action: 'look', zoom: -event.delta * .15};
        if (event.type !== 'pick') return null;
        // The human chooses a control in the existing action panel. Reading its
        // current form only translates that explicit choice into a public action.
        const mode = document.querySelector('#kinds [aria-pressed="true"]')?.textContent?.trim();
        if (mode === 'hold' || mode === 'grip') return {action: mode, x: event.x, y: event.y};
        if (mode !== 'fold') return null;
        const field = document.querySelector('#form [data-name="degrees"]');
        const degrees = field?.value === '' || !field ? 180 : Number(field.value);
        const open = engine.snapshot().session !== null;
        return open ? {action: 'fold', degrees} : {action: 'fold', x: event.x, y: event.y, degrees};
      },
      controls: {
        hint: 'Choose hold, grip or fold in the action panel, then click the panel or edge. A blank fold angle means 180°. Enter another signed angle for a partial fold. An open hinge continues without another edge selection. Right-drag to look; wheel to zoom.',
        buttons: [
          {label: 'Initial view', action: {action: 'front'}},
          {label: 'Release hands', action: {action: 'release'}},
          {label: '+15° on open hinge', action: {action: 'fold', degrees: 15}},
          {label: '−15° on open hinge', action: {action: 'fold', degrees: -15}}
        ]
      }
    };
  }
};
