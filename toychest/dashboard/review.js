export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const media = p => '/media/' + p.split('/').map(encodeURIComponent).join('/');
export const abilities = {perception:'Perception · 基础感知',control:'Control · 身体控制',exploration:'Exploration · 主动探索',induction:'Induction · 规律归纳'};
export const abilityKey = meta => Object.hasOwn(abilities, meta.ability) ? meta.ability : 'unclassified';
export function abilityText(meta) {
  const primary = abilities[abilityKey(meta)] ?? '待分类';
  const secondary = (meta.secondary_abilities ?? []).filter(a => a !== meta.ability && Object.hasOwn(abilities, a)).map(a => abilities[a]);
  return [primary, secondary.length ? '次要：' + secondary.join('、') : ''].filter(Boolean).join(' · ');
}
export const kind = t => t.kind ?? (t.agent === 'oracle' ? 'oracle' : t.agent.startsWith('negative-') ? 'negative' : t.agent === 'human' ? 'human' : 'model');
export function modelLabels(trials) {
  return [...new Set(trials.filter(t => kind(t) === 'model').map(t => t.agent))].sort();
}
export function stats(trials) {
  const selected = new Map(), valid = new Map(), result = {};
  for (const t of [...trials].sort((a,b)=>b.mtime-a.mtime || b.path.localeCompare(a.path))) {
    const key = JSON.stringify([t.agent,t.seed]);
    if (!selected.has(key)) selected.set(key,t);
    if (['success','failed'].includes(t.status) && !valid.has(key)) valid.set(key,t);
  }
  for (const [key,t] of selected) {
    const row = result[t.agent] ??= {success:0,n:0,errors:0,running:0};
    if (valid.has(key)) {
      const scored = valid.get(key);
      row.n++; row.success += scored.status === 'success';
      if (scored.rescored) row.rescored = (row.rescored ?? 0) + 1;
    }
    if (t.status === 'running') row.running++;
    else if (!['success','failed'].includes(t.status)) row.errors++;
  }
  return result;
}
export function statusTag(t) {
  if (t.status === 'excluded') return '<span class="tag grey">复核不计分</span>';
  if (t.rescored) {
    const success=t.status==='success', negative=kind(t)==='negative';
    return `<span class="tag ${success!==negative?'green':'red'}" title="原成绩：${esc(t.recorded_status)}">复核修正 · ${success?(negative?'负例意外成功':'成功'):(negative?'按预期失败':'失败')}</span>`;
  }
  if (t.status === 'success') return `<span class="tag ${kind(t)==='negative'?'red':'green'}">${kind(t)==='negative'?'负例意外成功':'成功'}</span>`;
  if (t.status === 'failed') return `<span class="tag ${kind(t)==='negative'?'green':'red'}">${kind(t)==='negative'?'按预期失败':'失败'}</span>`;
  return `<span class="tag grey">${esc({technical_failure:'技术异常',environment_error:'环境异常',running:'运行中'}[t.status] ?? t.status)}</span>`;
}
export function score(s, label) {
  if (!s) return '';
  const rate = s?.n ? `${s.success}/${s.n} · ${(s.success/s.n*100).toFixed(0)}%` : '未完成评测';
  return `<div class="score ${s?.n ? s.success===s.n?'ok':'bad':'run'}"><b>${esc(label)}</b>${rate}
    ${s?.rescored?`<small>含复核修正 ${s.rescored} 局</small>`:''}
    ${s?.errors?`<small>异常 / 不计分 ${s.errors} 局</small>`:''}${s?.running?`<small>运行中 ${s.running}</small>`:''}</div>`;
}
