// Browser-side task host. All task mutations are serialized through one queue.
let definition, instance, seed, clock = 'action', interval = 0.1;
let timer = null, lastTick = 0, locked = false, queue = Promise.resolve();
let animated = false, recording = false;
let fixedFramePhase = 0;
let idleWait = null;
let legacyWaitPending = false;
const reject = error => ({accepted: false, error});

async function drawFrame() {
  await instance.render();
  if (recording) await window.captureVideoFrame(document.querySelector('#scene').toDataURL('image/jpeg', .92));
}
async function present(dt = 0.04) {
  const started = performance.now();
  await drawFrame();
  if (animated) await new Promise(resolve => setTimeout(resolve, Math.max(0, dt * 1000 - (performance.now() - started))));
}

async function advancePassive(dt) {
  // Support both free-advancing fixed-substep engines (which accumulate
  // fractional dt across calls and advance in multiples of h) and legacy
  // action-clock packages that gate integration on a submitted passive wait.
  let bridgedWait = false;
  while (true) {
    const before = instance.time();
    await instance.advance(dt);
    const advanced = instance.time() - before;
    if (!instance.busy()) legacyWaitPending = false;
    if (!Number.isFinite(advanced) || advanced < 0)
      throw new Error('Passive settlement received an invalid simulation time advance');
    if (instance.status().phase !== 'active' || advanced > 1e-12) return;
    if (clock !== 'action' || instance.busy()) return;
    if (bridgedWait)
      throw new Error('Declared passive wait must advance simulation time');
    if (!idleWait) throw new Error('Legacy action-clock environment has no declared passive wait');
    const result = await instance.submit({...idleWait});
    if (!result?.accepted) throw new Error('Legacy action-clock environment must support passive wait');
    legacyWaitPending = true;
    bridgedWait = true;
  }
}

async function advanceFixed(duration = interval, passive = false) {
  // Use the same simulation steps live and in a recorded replay. Rendering must
  // never change integration, and a long-running action must not delay observation.
  const started = performance.now();
  let remaining = duration;
  while (remaining > 1e-12) {
    const dt = Math.min(0.02, remaining, 0.04 - fixedFramePhase);
    if (passive && instance.status().phase !== 'active') break;
    if (passive) await advancePassive(dt);
    else await instance.advance(dt);
    remaining -= dt;
    fixedFramePhase += dt;
    if (fixedFramePhase >= 0.04 - 1e-12) {
      fixedFramePhase = 0;
      if (animated || recording) await present();
    }
  }
  // Show the exact interval boundary in the human UI. Video samples stay on the
  // 25 fps simulation grid, including when interval is not a multiple of 0.04 s.
  if (animated) {
    await instance.render();
    const delay = duration * 1000 - (performance.now() - started);
    if (delay > 0) await new Promise(resolve => setTimeout(resolve, delay));
  }
}

function ready() {
  if (!instance) throw new Error('Task has not been loaded/reset');
}
function realtimeTick() {
  if (locked || !instance) return;
  const now = performance.now();
  const dt = Math.max(0, (now - lastTick) / 1000);
  lastTick = now;
  try {
    if (instance.status().phase === 'active' && dt > 0) instance.advance(dt);
    if (animated) instance.render();
  } catch (error) { console.error(error); }
}
function serialized(fn, requireInstance = true) {
  const operation = queue.then(async () => {
    if (requireInstance) ready();
    locked = true;
    try { return await fn(); }
    finally { locked = false; }
  });
  queue = operation.catch(() => {});
  return operation;
}
async function collectObservation() {
  await instance.render();
  const publicState = await instance.observe();
  const image = instance.capture ? await instance.capture()
    : document.querySelector('#scene').toDataURL('image/png');
  const status = instance.status(), time = instance.time(), busy = instance.busy();
  if (!['active', 'success', 'failed'].includes(status.phase)) throw new Error('Invalid task phase');
  if (!Number.isFinite(time) || time < 0) throw new Error('Invalid simulation time');
  if (typeof busy !== 'boolean') throw new Error('Invalid busy flag');
  if (!publicState.feedback || typeof publicState.feedback !== 'object' || Array.isArray(publicState.feedback))
    throw new Error('Invalid feedback');
  if (publicState.text != null && typeof publicState.text !== 'string') throw new Error('Invalid public text');
  return {image, feedback: publicState.feedback, text: publicState.text ?? null,
    busy, time, phase: status.phase, termination: status.termination ?? null};
}
async function dispose() {
  if (timer !== null) clearInterval(timer);
  timer = null;
  const previous = instance;
  instance = null;
  if (previous?.destroy) await previous.destroy();
}

// Called only while holding the serialized queue. Do not enqueue reset() from act().
async function rebuild(requestedSeed) {
  await dispose();
  const canvas = document.createElement('canvas');
  canvas.id = 'scene';
  [canvas.width, canvas.height] = definition.canvas ?? [960, 640];
  document.querySelector('#scene').replaceWith(canvas);
  instance = await definition.create({seed: requestedSeed, canvas});
  seed = requestedSeed;
  fixedFramePhase = 0;
  legacyWaitPending = false;
  for (const method of ['submit', 'advance', 'busy', 'time', 'observe', 'status', 'render', 'snapshot'])
    if (typeof instance[method] !== 'function') throw new Error(`Missing task method: ${method}`);
  if (clock === 'realtime') {
    lastTick = performance.now(); timer = setInterval(realtimeTick, 10);
  }
  const observation = await collectObservation();
  if (recording) for (let i = 0; i < 8; i++) await drawFrame();
  return observation;
}

window.toychest = {
  playback(options) { animated = !!options.animated; recording = !!options.recording; },
  // A task maps gestures to ordinary public actions; it never mutates physics here.
  gesture(event) { return serialized(() => instance.gesture?.(event) ?? null); },
  controls() { return serialized(() => instance.controls ?? null); },
  preview() { return serialized(async () => {
    await instance.render();
    return {...instance.status(), ...await instance.observe(), busy: instance.busy(), time: instance.time()};
  }); },
  videoFrame() { return serialized(drawFrame); },
  async load({taskUrl, clock: requested = 'action', interval: requestedInterval = 0.1, idleWait: requestedIdleWait = null}) {
    if (!['action', 'fixed', 'realtime'].includes(requested)) throw new Error(`Unsupported clock: ${requested}`);
    if (!Number.isFinite(requestedInterval) || requestedInterval <= 0) throw new Error('Invalid interval');
    return serialized(async () => {
      await dispose();
      clock = requested; interval = requestedInterval;
      idleWait = requestedIdleWait;
      definition = (await import(`${taskUrl}/env/task.js`)).default;
      if (typeof definition?.create !== 'function') throw new Error('Missing task create()');
      this.taskUrl = taskUrl; this.solution = null;
    }, false);
  },
  reset(requestedSeed) { return serialized(() => rebuild(requestedSeed), false); },
  observe() { return serialized(collectObservation); },
  // Host-owned outcome evaluation, never an agent action.
  // Keep all controls/grips as submitted. Idle does not mean physics has settled.
  settle(dt = 0.25) {
    return serialized(async () => {
      if (dt !== 0.25) throw new Error('Settlement uses 0.25-second intervals');
      if (timer !== null) clearInterval(timer);
      timer = null;
      const before = instance.time();
      if (instance.status().phase === 'active') await advanceFixed(dt, true);
      // If a legacy wait-gated action-clock task ended a short wait mid-substep,
      // top up the remaining shortfall so the full 0.25s settlement interval advances.
      while (clock === 'action' && instance.status().phase === 'active' && (before + dt - instance.time()) > 1e-8) {
        const deficit = before + dt - instance.time();
        await advancePassive(Math.min(0.02, deficit));
      }
      const status = instance.status(), elapsed = instance.time() - before;
      if (status.phase === 'active' && Math.abs(elapsed - dt) > 1e-8)
        throw new Error('Passive settlement must advance time even when the toy is not busy');
      return {...status, time: instance.time(), busy: instance.busy() && !legacyWaitPending};
    });
  },
  act(action) {
    return serialized(async () => {
      if (action?.action === 'reset') {
        if (Object.keys(action).length !== 1) return reject('reset takes no arguments');
        if (instance.status().phase === 'success') return reject('task is terminal');
        await rebuild(seed);
        return {accepted: true, error: null};
      }
      if (instance.status().phase !== 'active') return reject('task is terminal');
      const noop = action?.noop === true && Object.keys(action).length === 1;
      if (noop && clock === 'action') return reject('noop is not available under the action clock');
      const before = instance.time();
      const result = noop ? {accepted: true, error: null} : await instance.submit(action);
      if (typeof result?.accepted !== 'boolean') throw new Error('Invalid submit result');
      if (clock === 'fixed') {
        await advanceFixed();
        if (instance.status().phase === 'active' && Math.abs(instance.time() - before - interval) > 1e-8)
          throw new Error('Fixed-clock task must advance the full interval, including while idle or busy');
      }
      else if (clock === 'action' && result.accepted) {
        let elapsed = 0;
        for (let i = 0; i < 30000 && instance.busy() && instance.status().phase === 'active'; i++) {
          await instance.advance(0.02);
          elapsed += 0.02;
          if ((animated || recording) && elapsed >= 0.04 - 1e-9) { await present(); elapsed = 0; }
        }
        if (instance.busy() && instance.status().phase === 'active') throw new Error('Action did not finish within 600 simulated seconds');
        if ((animated || recording) && elapsed > 0) await present(elapsed);
      }
      if (clock !== 'fixed' && (animated || recording)) await drawFrame();
      return {accepted: result.accepted, error: result.error ?? null};
    });
  },
  snapshot() { return serialized(() => instance.snapshot()); },
  async loadSolution() {
    const module = await import(`${this.taskUrl}/solution/solve.js`);
    this.solution = typeof module.next === 'function' ? module : module.default;
    if (typeof this.solution?.next !== 'function') throw new Error('Missing oracle next()');
  },
  async oracle(context) {
    if (!this.solution) await this.loadSolution();
    return this.solution.next(await this.snapshot(), context);
  },
  stop() { return serialized(dispose, false); }
};
