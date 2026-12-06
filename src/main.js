/* It Fades / Ça se dégrade — interface « Lanterne ». Communique avec plugin.js par messages.
 * Tous les textes passent par i18n.js ; le sandbox ne renvoie que des codes d'erreur. */
import './ui.css';
import * as PAL from './core.js';
import { LANGS, initLang, getLang, setLang, t, tn, num, errorText } from './i18n.js';

const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ================================================================ RPC
let reqSeq = 0; const pending = new Map();
/** Erreur traduite à partir d'un code (+ variables) renvoyé par le sandbox. */
function codedError(err) {
  const e = new Error(typeof err === 'string' ? err : errorText(err && err.code, err && err.vars));
  e.code = err && err.code; e.vars = err && err.vars; return e;
}
function call(type, payload) {
  return new Promise((resolve, reject) => {
    const reqId = ++reqSeq;
    const timer = setTimeout(() => { if (pending.has(reqId)) { pending.delete(reqId); reject(new Error(t('rpc.timeout', { type }))); } }, 20000);
    pending.set(reqId, { resolve: v => { clearTimeout(timer); resolve(v); }, reject: e => { clearTimeout(timer); reject(e); } });
    parent.postMessage({ type, reqId, payload }, '*');
  });
}
window.addEventListener('message', ev => {
  if (ev.source !== window.parent) return; // n'accepte que les messages de Penpot
  const m = ev.data; if (!m || !m.type) return;
  if (m.type === 'reply') { const p = pending.get(m.reqId); if (!p) return; pending.delete(m.reqId); m.error ? p.reject(codedError(m.error)) : p.resolve(m.result); }
  else if (m.type === 'selection') { $('#c-sel').disabled = !m.payload || !m.payload.count; }
  else if (m.type === 'toast') toast(m.payload);
});
function toast(msg) { const el = $('#toast'); el.textContent = msg; el.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('show'), 2600); }
async function safe(fn) { try { return await fn(); } catch (e) { toast('⚠ ' + e.message); console.error(e); } }

// ================================================================ état
// S.base = échelle calculée ; S.over = réglages manuels { palier: '#hex' } ; S.gen = base + réglages manuels
const S = { hex: '#2563EB', base: null, gen: null, over: {}, open: null, existing: new Set(), legacy: [], legacyHidden: false, tokensAvailable: true, invalid: false, noTokensNote: false, run: null };

const STAR = () => `<svg class="star" viewBox="0 0 24 24" role="img" aria-label="${esc(t('star.aria'))}"><path d="M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.5 6 20.9l1.3-6.7-5-4.7 6.8-.8z"/></svg>`;
const EXISTS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const lvl = v => t('level.' + PAL.level(v));
const pill = (v, who) => {
  const code = PAL.level(v), cls = v >= 4.5 ? 'pass' : v >= 3 ? 'warn' : 'neu';
  const tip = t('tip.' + who, { tip: t('tip.' + code) });
  return `<span class="pill ${cls} tip" tabindex="0" data-tip="${esc(tip)}"><span class="dot dot-${who}"></span><span class="sr">${esc(t('sr.' + who))}</span>${num(v)}<em>${esc(t('level.' + code))}</em></span>`;
};

// ================================================================ langue
function applyStatic() {
  const lang = getLang();
  document.documentElement.lang = lang;
  document.title = t('app.title');
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
  document.querySelectorAll('[data-i18n-title]').forEach(el => { el.title = t(el.dataset.i18nTitle); });
  document.querySelectorAll('[data-i18n-aria]').forEach(el => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  document.querySelectorAll('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
}
function changeLang(lang) {
  if (!LANGS.includes(lang) || lang === getLang()) return;
  setLang(lang);
  call('setSetting', { key: 'lang', value: lang }).catch(() => {});
  applyStatic(); render(); refreshBtn();
  if (S.noTokensNote) footInfo(`<span class="ko">⚠ ${esc(t('init.noTokensApi'))}</span>`);
  else if (S.run) footInfo(buildReport(S.run));
}
document.querySelectorAll('.lang button').forEach(b => { b.onclick = () => changeLang(b.dataset.lang); });

// ================================================================ calcul
const hueName = () => ($('#c-name').value || '').trim() || 'brand';
function compute() {
  S.base = PAL.generateScale(S.hex, hueName());
  S.gen = S.base.error ? S.base : PAL.withOverrides(S.base, S.over);
  return S.gen;
}
const stepOf = n => S.gen && S.gen.steps.find(s => s.step === n);
const baseStepOf = n => S.base && S.base.steps.find(s => s.step === n);

// ================================================================ rendu
function cellsHtml(s) {
  const open = S.open === s.step;
  return `
      <span class="step">${s.label}${s.anchor ? STAR() : ''}</span>
      <button class="swatch" type="button" data-edit="${s.step}" aria-expanded="${open}" aria-label="${esc(t('swatch.aria', { label: s.label, hex: s.hex }))}" style="background:${s.hex};color:${s.text}"><b>${s.hex}</b><i>Aa</i></button>
      <span class="ratios">${pill(s.onWhite, 'white')}${pill(s.onBlack, 'black')}</span>
      <span class="status">${s.outOfGamut ? `<span class="pill warn tip" tabindex="0" data-tip="${esc(t('tip.gamut'))}">${esc(t('badge.gamut'))}</span>` : ''}${s.modified ? `<span class="pill neu tip" tabindex="0" data-tip="${esc(t('tip.modified'))}">${esc(t('badge.modified'))}</span>` : ''}<span class="exists tip" tabindex="0" data-tip="${esc(t('tip.exists'))}" data-exists="${s.label}" style="display:none">${EXISTS}${esc(t('badge.exists'))}</span></span>`;
}
function panelHtml(s) {
  const L = Math.round(PAL.lightnessOf(s.hex) * 1000) / 10;
  return `
      <div class="panel">
        <div class="two">
          <div class="field"><label for="e-hex">${esc(t('panel.hex'))}</label><input class="input hex" id="e-hex" value="${s.hex}" maxlength="7" spellcheck="false" autocomplete="off"></div>
          <div class="field"><label for="e-l">${esc(t('panel.lightness'))}</label><input class="range" id="e-l" type="range" min="3" max="99" step="0.5" value="${L}" aria-valuetext="${L} %"></div>
        </div>
        <div class="panel-actions">
          <button class="btn ghost small" type="button" data-act="copy">${esc(t('panel.copy'))}</button>
          <button class="btn ghost small" type="button" data-act="reset" id="e-reset"${s.modified ? '' : ' disabled'}>${esc(t('panel.reset'))}</button>
          <button class="btn ghost small" type="button" data-act="close">${esc(t('panel.close'))}</button>
        </div>
      </div>`;
}
function rowHtml(s) {
  return `<li class="row${s.anchor ? ' base' : ''}${S.open === s.step ? ' open' : ''}" data-step="${s.step}"><div class="cells">${cellsHtml(s)}</div>${S.open === s.step ? panelHtml(s) : ''}</li>`;
}
function render() {
  const gen = compute();
  const err = $('#c-err');
  $('#c-swatch').style.background = S.hex;
  if (gen.error) {
    err.hidden = false; err.textContent = errorText(gen.error, gen);
    $('#scale').innerHTML = ''; $('#summary').innerHTML = ''; footInfo(); S.invalid = true; refreshBtn(); paintLegacy();
    return;
  }
  err.hidden = true; S.invalid = false;
  $('#scale').innerHTML = gen.steps.map(rowHtml).join('');
  renderSummary(); refreshBtn(); paintExists(); paintLegacy(); footInfo();
}
/** Met à jour une seule ligne (le panneau d'édition, et donc le curseur, n'est pas recréé). */
function updateRow(step) {
  S.gen = PAL.withOverrides(S.base, S.over);
  const s = stepOf(step), li = $(`#scale [data-step="${step}"]`);
  if (!s || !li) return render();
  li.querySelector('.cells').innerHTML = cellsHtml(s);
  const hx = $('#e-hex'); if (hx && document.activeElement !== hx) hx.value = s.hex;
  const rs = $('#e-reset'); if (rs) rs.disabled = !s.modified;
  renderSummary(); paintExists(); footInfo();
}
function renderSummary() {
  const g = S.gen, r = PAL.contrastRatio(PAL.parseHex(g.steps[0].hex), PAL.parseHex(g.steps[g.steps.length - 1].hex));
  $('#summary').innerHTML = [
    `<span class="pill pass">${esc(t('sum.black', { range: stepsRange(g.steps, 'onBlack') }))}</span>`,
    `<span class="pill pass">${esc(t('sum.white', { range: stepsRange(g.steps, 'onWhite') }))}</span>`,
    `<span class="pill neu">${esc(t('sum.extreme', { a: g.steps[0].label, b: g.steps[g.steps.length - 1].label, ratio: num(Math.round(r * 100) / 100) }))}</span>`,
  ].join('');
}
function stepsRange(steps, field) { const ok = steps.filter(s => s[field] >= 4.5); return ok.length ? ok[0].label + '–' + ok[ok.length - 1].label : '—'; }

const wantTokens = () => $('#opt-tokens').checked && S.tokensAvailable;
const wantColors = () => $('#opt-colors').checked;
const wantPills = () => $('#opt-pills').checked;
function refreshBtn() {
  const tk = wantTokens(), c = wantColors(), p = wantPills(), n = [tk, c, p].filter(Boolean).length;
  const b = $('#tok-create');
  b.textContent = t(n > 1 ? 'btn.createSel' : p ? 'btn.createPills' : c ? 'btn.addColors' : 'btn.createTokens');
  b.disabled = !!S.invalid || n === 0;
}
function footInfo(msg) {
  if (msg !== undefined) S.footHtml = msg; else S.footHtml = null;
  const set = ($('#c-set').value || '').trim() || 'primitives';
  const nMod = Object.keys(S.over).length;
  $('#foot-info').innerHTML = msg || (S.gen && !S.gen.error
    ? `${esc(t('foot.info', { n: S.gen.steps.length, set }))}${nMod ? ` · <span class="wa">${esc(tn('foot.modified', nMod))}</span>` : ''}`
    : '');
}
function paintExists() {
  $('#scale').querySelectorAll('[data-exists]').forEach(el => { el.style.display = S.existing.has(el.dataset.exists) ? '' : 'none'; });
}
function paintLegacy() {
  const n = S.legacy.length, box = $('#legacy');
  box.hidden = !n || S.legacyHidden;
  if (n) $('#legacy-msg').innerHTML = tn('legacy.msg', n);
}
function renderSets(sets) {
  if (!sets) return;
  $('#sets-list').innerHTML = sets.map(s => `<option value="${esc(s.name)}">${s.colors}${s.active ? '' : ' — off'}</option>`).join('');
}

// ================================================================ checkTokens (débouncé)
let checkTimer = null;
function applyCheck(r) {
  S.existing = new Set((r.existing || []).filter(e => !e.legacy).map(e => e.step));
  S.legacy = (r.existing || []).filter(e => e.legacy);
  renderSets(r.sets); paintExists(); paintLegacy();
}
function checkSoon() {
  if (!S.tokensAvailable) return;
  clearTimeout(checkTimer);
  checkTimer = setTimeout(() => safe(async () => {
    if (!S.gen || S.gen.error) return;
    applyCheck(await call('checkTokens', { prefix: S.gen.tokenPrefix }));
  }), 500);
}

// ================================================================ presse-papiers
async function copy(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch (e) {
    const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); toast(msg); } catch (e2) { toast('⚠ ' + t('toast.copyFail')); }
    ta.remove();
  }
}

// ================================================================ événements : couleur de base
function setHex(h) {
  if (Object.keys(S.over).length && h !== S.hex) { S.over = {}; S.open = null; toast(t('toast.overridesReset')); }
  S.hex = h; $('#c-hex').value = h; $('#c-pick').value = h.toLowerCase(); render(); checkSoon();
}
$('#c-swatch').onclick = () => $('#c-pick').click();
$('#c-pick').oninput = e => { const c = PAL.parseHex(e.target.value); if (c) setHex(PAL.toHex(c)); };
$('#c-hex').onchange = e => { const c = PAL.parseHex(e.target.value); if (!c) { e.target.value = S.hex; render(); return; } setHex(PAL.toHex(c)); };
$('#c-name').oninput = () => { S.legacyHidden = false; render(); checkSoon(); };
$('#c-set').oninput = () => footInfo();
$('#c-sel').onclick = () => safe(async () => { setHex(await call('fromSelection')); toast(t('toast.fromSel', { hex: S.hex })); });
$('#copy-css').onclick = () => S.gen && !S.gen.error && copy(':root {\n' + PAL.scaleToCssVars(S.gen) + '\n}', t('toast.cssCopied'));
$('#copy-json').onclick = () => S.gen && !S.gen.error && copy(PAL.scaleToDtcg(S.gen), t('toast.jsonCopied'));

// ================================================================ événements : aperçu modifiable
function setOver(step, hex) {
  const b = baseStepOf(step);
  if (!hex || (b && b.hex === hex)) delete S.over[step]; else S.over[step] = hex;
  updateRow(step);
}
const refocus = n => { const again = $(`#scale [data-edit="${n}"]`); if (again) again.focus(); };
$('#scale').addEventListener('click', e => {
  const sw = e.target.closest('[data-edit]');
  if (sw) { const n = +sw.dataset.edit; S.open = S.open === n ? null : n; render(); refocus(n); return; }
  const act = e.target.closest('[data-act]'); if (!act || S.open == null) return;
  const n = S.open;
  if (act.dataset.act === 'copy') { const s = stepOf(n); if (s) copy(s.hex, t('toast.hexCopied', { hex: s.hex })); }
  else if (act.dataset.act === 'reset') { delete S.over[n]; render(); refocus(n); }
  else if (act.dataset.act === 'close') { S.open = null; render(); refocus(n); }
});
$('#scale').addEventListener('input', e => {
  if (e.target.id !== 'e-l' || S.open == null) return;
  const b = baseStepOf(S.open); if (!b) return;
  const hex = PAL.withLightness(b.hex, +e.target.value / 100);
  if (hex) { e.target.setAttribute('aria-valuetext', e.target.value + ' %'); setOver(S.open, hex); }
});
$('#scale').addEventListener('change', e => {
  if (e.target.id !== 'e-hex' || S.open == null) return;
  const c = PAL.parseHex(e.target.value), cur = stepOf(S.open);
  if (!c) { e.target.value = cur ? cur.hex : ''; toast('⚠ ' + t('toast.hexInvalid')); return; }
  setOver(S.open, PAL.toHex(c));
  const L = PAL.lightnessOf(PAL.toHex(c)), r = $('#e-l'); if (r) r.value = Math.round(L * 1000) / 10;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && S.open != null) { const n = S.open; S.open = null; render(); refocus(n); }
});

// ================================================================ événements : création
['#opt-tokens', '#opt-colors', '#opt-pills'].forEach(id => { $(id).onchange = refreshBtn; });
const count = (r, st) => r.results.filter(x => x.status === st).length;
const summarize = r => {
  const parts = [];
  for (const [st, cls] of [['created', 'ok'], ['updated', 'ok'], ['renamed', 'ok'], ['exists', 'wa']])
    if (count(r, st)) parts.push(`<span class="${cls}">${esc(t('sum.' + st, { n: count(r, st) }))}</span>`);
  return parts.join(' · ') || esc(t('sum.none'));
};
const errText = e => (e && e.code) ? errorText(e.code, e.vars) : String((e && e.message) || e);
const fail = e => `<span class="ko">⚠ ${esc(errText(e))}</span>`;
/** Rapport de création, reconstruit dans la langue courante à partir des résultats bruts. */
function buildReport(run) {
  const lines = [];
  if (run.tokens) lines.push(run.tokens.err
    ? t('rep.tokensErr', { msg: fail(run.tokens.err) })
    : t('rep.tokens', { set: esc(run.tokens.r.setName), created: run.tokens.r.createdSet ? t('rep.setCreated') : '', summary: summarize(run.tokens.r) }));
  if (run.colors) lines.push(run.colors.err
    ? t('rep.colorsErr', { msg: fail(run.colors.err) })
    : t('rep.colors', { path: esc(run.colors.r.path), summary: summarize(run.colors.r) }));
  if (run.pills) {
    if (run.pills.err) lines.push(t('rep.pillsErr', { msg: fail(run.pills.err) }));
    else {
      const r3 = run.pills.r;
      const comp = `<span class="ok">${esc(tn('rep.pills.components', r3.components))}</span>`;
      const bound = r3.bound ? `<span class="ok">${esc(t('rep.pills.bound', { n: r3.bound }))}</span>` : '';
      const errs = r3.errors.length ? ` · <span class="ko">⚠ ${esc(r3.errors[0].step + ' : ' + r3.errors[0].message)}</span>` : '';
      lines.push(t('rep.pills', { board: esc(r3.board), components: comp, bound }) + errs);
    }
  }
  return lines.join('<br>');
}

$('#tok-create').onclick = () => safe(async () => {
  if (!S.gen || S.gen.error) throw new Error(errorText('INVALID_BASE'));
  const doTok = wantTokens(), doCol = wantColors(), doPil = wantPills();
  if (!doTok && !doCol && !doPil) throw new Error(errorText('NO_DESTINATION'));
  const btn = $('#tok-create'); btn.disabled = true;
  const overwrite = $('#tok-overwrite').checked;
  const nom = hueName();
  const steps = S.gen.steps.map(s => ({
    step: s.step, label: s.label, hex: s.hex, text: s.text,
    // lignes de texte des pastilles dessinées sur le canvas : déjà localisées
    wLine: `${t('pill.white')} ${num(s.onWhite)} ${lvl(s.onWhite)}`,
    bLine: `${t('pill.black')} ${num(s.onBlack)} ${lvl(s.onBlack)}`,
  }));
  const run = {};
  try {
    if (doTok) {
      try {
        const r = await call('createTokens', { setName: ($('#c-set').value || '').trim() || 'primitives', prefix: S.gen.tokenPrefix, steps, overwrite });
        call('setSetting', { key: 'setName', value: r.setName }).catch(() => {});
        call('setSetting', { key: 'prefix', value: S.gen.tokenPrefix }).catch(() => {});
        run.tokens = { r };
        renderSets(r.sets);
        applyCheck(await call('checkTokens', { prefix: S.gen.tokenPrefix }));
      } catch (e) { run.tokens = run.tokens || { err: e }; }
    }
    if (doCol) {
      try { run.colors = { r: await call('createColors', { path: nom, steps, overwrite }) }; }
      catch (e) { run.colors = { err: e }; }
    }
    if (doPil) {
      try { run.pills = { r: await call('createPalette', { name: nom, tokenPrefix: doTok ? S.gen.tokenPrefix : '', steps, overwrite }) }; }
      catch (e) { run.pills = { err: e }; }
    }
    S.run = run;
    footInfo(buildReport(run));
    toast(t('toast.done'));
  } finally { refreshBtn(); }
});

// ================================================================ renommage des anciens tokens (50 -> 050)
$('#legacy-skip').onclick = () => { S.legacyHidden = true; paintLegacy(); };
$('#legacy-go').onclick = () => safe(async () => {
  const r = await call('renameLegacy', { prefix: S.gen.tokenPrefix });
  const n = st => r.results.filter(x => x.status === st).length;
  toast(t('toast.renamed', { n: n('renamed') }) + (n('conflict') ? ' · ' + t('toast.conflicts', { n: n('conflict') }) : '') + (n('failed') ? ' · ' + t('toast.failed', { n: n('failed') }) : '') + ' : ' + t('toast.reapply'));
  applyCheck(await call('checkTokens', { prefix: S.gen.tokenPrefix }));
});

// ================================================================ démarrage
initLang();
applyStatic();
$('#c-pick').value = S.hex.toLowerCase();
render();
call('init').then(r => {
  S.tokensAvailable = !!r.tokensAvailable;
  if (!S.tokensAvailable) { $('#opt-tokens').checked = false; $('#opt-tokens').disabled = true; $('#opt-colors').checked = true; }
  renderSets(r.sets);
  if (r.settings) {
    if (r.settings.setName) $('#c-set').value = r.settings.setName;
    if (r.settings.prefix && r.settings.prefix.startsWith('color.')) { const p = r.settings.prefix.slice(6); if (p && !p.includes('.')) $('#c-name').value = p; }
    // langue : réglage mémorisé côté Penpot > détection du navigateur ; sans réglage, on mémorise la langue détectée
    if (LANGS.includes(r.settings.lang)) { if (r.settings.lang !== getLang()) { setLang(r.settings.lang); applyStatic(); } }
    else call('setSetting', { key: 'lang', value: getLang() }).catch(() => {});
  }
  if (!S.tokensAvailable) { S.noTokensNote = true; }
  render(); refreshBtn();
  if (S.noTokensNote) footInfo(`<span class="ko">⚠ ${esc(t('init.noTokensApi'))}</span>`);
  checkSoon();
}).catch(e => toast('⚠ ' + e.message));
