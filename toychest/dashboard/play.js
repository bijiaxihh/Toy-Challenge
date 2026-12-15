import './shell.js';
import {abilityText} from './review.js';
const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const taskId = new URLSearchParams(location.search).get('task');
const runtime = window.toychest;
let buttons = [], holdingControl = null, moveDurationControl = false;
let task, variants = [], current, pointer = null, pending = null, pumping = null;
let commands = Promise.resolve(), records = [], count = 0, seed = 1;

function enqueue(fn) {
  const promise = commands.then(fn);
  commands = promise.catch(error => { $('result').textContent = error.message; });
  return promise;
}
function attachCanvas() {
  const canvas = $('scene');
  canvas.tabIndex = 0; canvas.setAttribute('aria-label', '玩具交互画布');
  canvas.oncontextmenu = e => e.preventDefault();
  const point = e => { const r = canvas.getBoundingClientRect(); return {x:(e.clientX-r.left)/r.width, y:(e.clientY-r.top)/r.height}; };
  canvas.onpointerdown = e => {
    if (pointer || (e.button !== 0 && e.button !== 2)) return;
    e.preventDefault(); canvas.focus({preventScroll:true}); canvas.setPointerCapture(e.pointerId);
    const p = point(e), active = pointer = {id:e.pointerId, previous:p, mode:e.button === 2 ? 'camera' : 'pending'};
    enqueue(async () => {
      if (active.mode !== 'pending') return;
      const action = await runtime.gesture({type:'pick', ...p});
      active.mode = action ? 'toy' : 'camera';
      if (action) await perform(action);
    });
  };
  canvas.onpointermove = e => {
    if (!pointer || e.pointerId !== pointer.id) return;
    pending = {...point(e), rotate:e.shiftKey, alt:e.altKey, pointer};
    drain();
  };
  const finish = e => {
    if (!pointer || e.pointerId !== pointer.id) return;
    const active = pointer;
    pointer = null;
    enqueue(async () => {
      // Apply the final coalesced pointer position before releasing.
      if (pending?.pointer === active) { const last = pending; pending = null; await movePointer(last); }
      if (active.mode === 'toy') {
        const action = await runtime.gesture({type:'release'});
        if (action) await perform(action);
      }
    });
    if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
  };
  canvas.onpointerup = finish;
  canvas.onpointercancel = finish;
  canvas.onlostpointercapture = finish;
  canvas.addEventListener('wheel', e => {
    e.preventDefault(); enqueue(async () => { const action = await runtime.gesture({type:'zoom',delta:e.deltaY}); if (action) await perform(action); });
  }, {passive:false});
}
async function movePointer(event) {
  const active = event.pointer;
  const dx = event.x - active.previous.x, dy = event.y - active.previous.y;
  active.previous = {x:event.x, y:event.y};
  if (Math.abs(dx) + Math.abs(dy) < .001) return;
  if (active.mode === 'camera') { const action = await runtime.gesture({type:'orbit',dx,dy}); if (action) await perform(action); }
  else if (active.mode === 'toy') {
    const action = await runtime.gesture({type:'drag', x:event.x, y:event.y, dx, dy, rotate:event.rotate, alt:event.alt});
    if (action) await perform(action);
  }
}
function drain() {
  if (pumping) return;
  pumping = enqueue(async () => {
    while (pending) { const event = pending; pending = null; await movePointer(event); }
  }).finally(() => { pumping = null; if (pending) drain(); });
}
async function update() {
  const state = await runtime.preview();
  $('phase').textContent = {active:'可以操作', success:'完成', failed:'本局结束'}[state.phase] ?? state.phase;
  $('count').textContent = `${count} 次操作`;
  $('feedback').textContent = state.text ?? (state.feedback?.contact ? '接触：' + state.feedback.contact : '');
  $('banner').textContent = state.phase === 'success' ? '完成！' : state.phase === 'failed' ? '本局结束：' + (state.termination ?? '') : '';
  $('banner').style.color = state.phase === 'success' ? 'var(--ok)' : 'var(--bad)';
  return state;
}
async function perform(action) {
  if (Array.isArray(action)) { for (const item of action) { const result = await perform(item); if (!result.accepted || item.action === 'reset') break; } return; }
  if (moveDurationControl && ['move','rotate'].includes(action.action) && action.duration === undefined) {
    const field = $('motionDuration'), raw = field?.value.trim() ?? '';
    if (field?.validity.badInput) throw new Error('运动时长必须为正秒数，或留空使用自动时长');
    if (raw !== '') {
      const duration = Number(raw);
      if (!Number.isFinite(duration) || duration <= 0) throw new Error('运动时长必须为正秒数，或留空使用自动时长');
      action = {...action, duration};
    }
  }
  const result = await runtime.act(action);
  count++;
  if (action.action === 'reset' && result.accepted) {
    pointer = pending = null; holdingControl = null;
    attachCanvas();
    await setupControls();
  }
  const state = await update();
  records.push({type:'action', action, result, observation:state});
  const li = document.createElement('li'); li.textContent = JSON.stringify(action) + (result.accepted ? '' : ' · ' + result.error);
  $('history').append(li);
  $('result').textContent = result.accepted ? '' : result.error;
  return result;
}
async function start() {
  pointer = pending = null; holdingControl = null; moveDurationControl = false;
  const value = Number($('seed').value);
  if (!Number.isSafeInteger(value)) throw new Error('Seed 必须是整数');
  seed = value;
  await runtime.reset(seed);
  records = [{type:'reset', seed}]; count = 0;
  $('history').innerHTML = ''; $('result').textContent = '';
  attachCanvas();
  await setupControls();
  await update();
}
async function setupControls() {
  const controls = await runtime.controls();
  $('hint').textContent = controls?.hint ?? '使用动作控制面板，按题目说明操作玩具。';
  buttons = [...(controls?.buttons ?? [])];
  if (task.run.clock === 'fixed') buttons.push({label:`等待 ${task.run.interval} 秒`, action:{noop:true}});
  moveDurationControl = Boolean(controls?.moveDuration);
  $('directControls').hidden = !buttons.length && !moveDurationControl && !controls?.sliders?.length;
  $('directControls').innerHTML = buttons.map((b,i)=>`<button class="btn" data-control="${i}">${esc(b.label)}</button>`).join('')
    + (controls?.sliders ?? []).map((s,i)=>`<label class="steering">${esc(s.label)} <output>${s.value}${esc(s.unit ?? '°')}</output><input type="range" data-slider="${i}" min="${s.min}" max="${s.max}" step="${s.step}" value="${s.value}"></label>`).join('');
  if (moveDurationControl) $('directControls').insertAdjacentHTML('afterbegin', `<label>${esc(controls.moveDuration.label)} <input id="motionDuration" type="number" step="any" placeholder="自动" aria-label="运动时长（秒，留空自动）"></label><span>${esc(controls.moveDuration.note)}</span>`);
  for (const b of $('directControls').querySelectorAll('button')) {
    const control = buttons[b.dataset.control];
    if (control.repeat) {
      b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); startHold(control); };
      b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => { holdingControl = null; };
    } else b.onclick = () => enqueue(() => manual(control.action));
  }
  for (const el of $('directControls').querySelectorAll('input[data-slider]')) {
    const slider = controls.sliders[el.dataset.slider];
    let latest = null, running = false;
    el.oninput = () => {
      const value = Number(el.value); el.previousElementSibling.textContent = value+(slider.unit ?? '°'); latest = value;
      if (running) return;
      running = true;
      enqueue(async () => { try { while (latest !== null) { const next = latest; latest = null; await manual({action:slider.action,[slider.field]:next}); } } finally { running=false; } });
    };
  }
}
function startHold(control) {
  if (holdingControl) return;
  holdingControl = control;
  async function tick() {
    if (holdingControl !== control) return;
    try {
      await enqueue(async () => {
        if (holdingControl !== control) return;
        const state = await runtime.preview();
        if (!state.feedback?.holding) {
          const pick = buttons.find(b=>b.action.action==='pick');
          if (pick) await perform(pick.action);
        }
        const result = await perform(control.action);
        if (!result.accepted || (await runtime.preview()).phase !== 'active') holdingControl=null;
      });
      if (holdingControl === control) setTimeout(tick,0);
    } catch { holdingControl=null; }
  }
  tick();
}
function renderForm() {
  $('kinds').innerHTML = variants.map((v,i) => `<button class="btn small" data-i="${i}" aria-pressed="${v === current}">${esc(v.tag ?? '动作')}</button>`).join('');
  for (const b of $('kinds').querySelectorAll('button')) b.onclick = () => { current = variants[b.dataset.i]; renderForm(); };
  const fields = new Set(current.fields.map(([name]) => name));
  $('formHint').textContent = current.tag === 'move' && ['right','lift','away','pitch','yaw','roll'].every(name => fields.has(name))
    ? '可在同一次移动中设置平移和转角。单位见各项说明；选填项留空使用任务默认值。'
    : '按题目说明填写这一次动作。选填项留空使用任务默认值。';
  $('form').innerHTML = current.fields.map(([name,spec],i) => {
    const required = current.required.includes(name), id = `action-field-${i}`;
    const attrs = `id="${id}" aria-describedby="${id}-hint" data-name="${esc(name)}" data-type="${esc(spec.type)}"${required ? ' required' : ''}`;
    const input = spec.enum
      ? `<select ${attrs}><option value="">${required ? '请选择' : '默认'}</option>${spec.enum.map(v=>`<option value="${esc(v)}">${esc(v)}</option>`).join('')}</select>`
      : `<input ${attrs} type="${['number','integer'].includes(spec.type)?'number':'text'}" step="${spec.type === 'integer' ? '1' : 'any'}" placeholder="${required ? '必填' : '默认'}">`;
    return `<div class="field"><label for="${id}">${esc(spec.title ?? name)}${required ? ' *' : ''}</label><div class="muted" id="${id}-hint">${esc(spec.description ?? '')}</div>${input}</div>`;
  }).join('');
}
function formAction() {
  const action = current.tag ? {action:current.tag} : {};
  for (const el of $('form').querySelectorAll('[data-name]')) if (el.value !== '')
    action[el.dataset.name] = ['number','integer'].includes(el.dataset.type) ? Number(el.value) : el.value;
  return action;
}
async function manual(action) {
  const response = await fetch('/api/validate', {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({task:taskId,action})});
  const result = await response.json();
  if (!result.accepted) throw new Error(result.error);
  if (action.action === 'steer' && !(await runtime.preview()).feedback?.holding) {
    const pick = buttons.find(b=>b.action.action==='pick'); if(pick) await perform(pick.action);
  }
  return perform(action);
}
$('restart').onclick = () => enqueue(start);
$('reset').onclick = () => enqueue(() => manual({action:'reset'}));
$('form').onsubmit = e => { e.preventDefault(); const action = formAction(); enqueue(() => manual(action)); };
$('sendJson').onclick = () => enqueue(() => manual(JSON.parse($('json').value)));
$('export').onclick = () => enqueue(async () => {
  const report = {task:{id:taskId, version:task.meta.version, hash:task.hash}, seed,
    kind:'human-debug', exportedAt:new Date().toISOString(), events:records,
    final:await runtime.preview(), image:$('scene').toDataURL('image/png')};
  const url = URL.createObjectURL(new Blob([JSON.stringify(report,null,2)], {type:'application/json'}));
  const a = document.createElement('a'); a.href=url; a.download=`${taskId.replaceAll('/','-')}-seed${seed}-debug.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
document.addEventListener('keydown', e => {
  if (['INPUT','TEXTAREA','SELECT'].includes(e.target.tagName) || e.repeat || e.ctrlKey || e.metaKey) return;
  const control = buttons.find(b => b.key === e.key.toLowerCase());
  if (control) { e.preventDefault(); if(control.repeat)startHold(control);else enqueue(() => manual(control.action)); }
});
document.addEventListener('keyup', () => { holdingControl=null; });
window.addEventListener('blur', () => { holdingControl=null; });
window.addEventListener('pagehide', () => runtime.stop());
try {
  if (!taskId) throw new Error('请先从题目总览选择一题');
  const response = await fetch('/api/task?id=' + encodeURIComponent(taskId));
  task = await response.json();
  if (!response.ok || task.error) throw new Error(task.error ?? '题目不存在');
  $('title').textContent = '试玩 · ' + task.meta.title;
  $('ability').textContent = abilityText(task.meta);
  $('detail').href = '/task?id=' + encodeURIComponent(taskId);
  $('instruction').textContent = task.instruction;
  const packageSchema = task.task_schema ?? task.schema;
  variants = (packageSchema.oneOf ?? packageSchema.anyOf ?? [packageSchema]).map(node => ({tag:node.properties?.action?.const,
    required:node.required ?? [], fields:Object.entries(node.properties ?? {}).filter(([,spec])=>spec.const===undefined)}));
  current = variants[0]; renderForm();
  runtime.playback({animated:true});
  await runtime.load({taskUrl:'/tasks/'+taskId.split('/').map(encodeURIComponent).join('/'),clock:task.run.clock,interval:task.run.interval});
  await start();
} catch (error) { $('banner').textContent = error.message; }
