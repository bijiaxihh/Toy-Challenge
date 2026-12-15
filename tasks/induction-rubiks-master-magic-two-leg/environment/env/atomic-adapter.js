import legacy from './fixture-engine.js';

// New flat hinges use exactly the old geometric edge picker and ONE old fold.
// An established physical hinge keeps its signed axis basis through look/grip.
export function createAtomic(options) {
  const engine = legacy.create(options);
  let signBasis = null;
  const events = [];
  const reject = error => ({accepted: false, error});
  return {
    ...engine,
    submit(action) {
      if (action.action === 'edge') return reject('Use one coordinate-bearing fold for a new hinge.');
      if (action.action !== 'fold') return engine.submit(action);
      if (engine.busy()) return reject('The manipulation is still moving.');
      if (!Number.isFinite(action.degrees) || Math.abs(action.degrees) > 180) return reject('Use a signed relative angle between -180 and 180 degrees.');
      const open = engine.snapshot().session !== null;
      const hasX = Object.hasOwn(action, 'x'), hasY = Object.hasOwn(action, 'y');
      if (hasX !== hasY) return reject('Supply both image coordinates, or neither for an open hinge.');
      if (open) {
        // Coordinates never retarget an already open physical hinge.
        if (hasX) return reject('Continue or reverse the open hinge with degrees only.');
        events.push({kind: 'continue', degrees: action.degrees, signBasis});
        return engine.continueOpen(action.degrees, signBasis);
      }
      signBasis = null;
      if (!hasX) return reject('Choose a visible edge for a new flat-state fold.');
      if (![action.x, action.y].every(v => Number.isFinite(v) && v >= 0 && v <= 1)) return reject('Use normalized image coordinates.');
      const pick = engine.submit({action: 'edge', x: action.x, y: action.y});
      events.push({kind: 'edge', accepted: pick.accepted, x: action.x, y: action.y});
      if (!pick.accepted) return pick; // Never fall back to a retained UI selector.
      const fold = engine.submit({action: 'fold', degrees: action.degrees});
      events.push({kind: 'fold', accepted: fold.accepted, degrees: action.degrees});
      if (fold.accepted && engine.snapshot().session) signBasis = engine.snapshot().selected.toward;
      return fold;
    },
    advance(dt) {
      engine.advance(dt);
      if (!engine.snapshot().session) signBasis = null;
    },
    audit: () => ({signBasis, events: structuredClone(events)})
  };
}
