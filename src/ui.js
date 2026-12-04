/* Ça se dégrade — interface « Lanterne ». Communique avec plugin.js par messages. */
'use strict';
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ================================================================ RPC
let reqSeq = 0; const pending = new Map();
function call(type, payload) {
  return new Promise((resolve, reject) => {
    const reqId = ++reqSeq;
    const timer = setTimeout(() => { if (pending.has(reqId)) { pending.delete(reqId); reject(new Error(`Pas de réponse du plugin (${type}). Rechargez le plugin.`)); } }, 20000);
    pending.set(reqId, { resolve: v => { clearTimeout(timer); resolve(v); }, reject: e => { clearTimeout(timer); reject(e); } });
    parent.postMessage({ type, reqId, payload }, '*');
  });
}
window.addEventListener('message', ev => {
  if (ev.source !== window.parent) return; // n'accepte que les messages de Penpot
  const m = ev.data; if (!m || !m.type) return;
  if (m.type === 'reply') { const p = pending.get(m.reqId); if (!p) return; pending.delete(m.reqId); m.error ? p.reject(new Error(m.error)) : p.resolve(m.result); }
  else if (m.type === 'selection') { $('#c-sel').disabled = !m.payload || !m.payload.count; }
  else if (m.type === 'toast') toast(m.payload);
});
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('show'), 2600); }
async function safe(fn) { try { return await fn(); } catch (e) { toast('⚠ ' + e.message); console.error(e); } }

// ================================================================ état
// S.base = échelle calculée ; S.over = réglages manuels { palier: '#hex' } ; S.gen = base + réglages manuels
const S = { hex: '#2563EB', base: null, gen: null, over: {}, open: null, existing: new Set(), legacy: [], legacyHidden: false, tokensAvailable: true, invalid: false };

const STAR = '<svg class="star" viewBox="0 0 24 24" aria-label="Teinte de base"><path d="M12 2.5l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.5 6 20.9l1.3-6.7-5-4.7 6.8-.8z"/></svg>';
const EXISTS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const fr = n => String(n).replace('.', ',');
const TIPS = {
  AAA: 'Excellent contraste (7 ou plus).',
  AA: 'Contraste suffisant (4,5 ou plus) pour du texte courant.',
  Gros: 'Suffisant seulement pour un grand texte (24 px et plus).',
  '—': 'Contraste insuffisant (moins de 3) : à éviter pour du texte.',
};
const pill = (v, who) => {
  const lbl = PAL.level(v), cls = v >= 4.5 ? 'pass' : v >= 3 ? 'warn' : 'neu';
  const tip = (who === 'white' ? 'Texte blanc : ' : 'Texte noir : ') + TIPS[lbl];
  return `<span class="pill ${cls} tip" tabindex="0" data-tip="${esc(tip)}"><span class="dot dot-${who}"></span><span class="sr">Texte ${who === 'white' ? 'blanc' : 'noir'}</span>${fr(v)}<em>${lbl}</em></span>`;
};
const TIP_GAMUT = 'Couleur trop vive pour un écran standard (sRGB) : elle a été légèrement adoucie. Le code hex reste valide.';
const TIP_EXISTS = 'Un token portant ce nom existe déjà dans ce fichier.';
const TIP_MOD = 'Palier ajusté à la main. Ouvrez-le pour le réinitialiser.';

// ================================================================ calcul
function compute() {
  const name = ($('#c-name').value || 'couleur');
  S.base = PAL.generateScale(S.hex, name);
  S.gen = S.base.error ? S.base : PAL.withOverrides(S.base, S.over);
  return S.gen;
}
const stepOf = n => S.gen && S.gen.steps.find(s => s.step === n);
const baseStepOf = n => S.base && S.base.steps.find(s => s.step === n);

// ================================================================ rendu
function cellsHtml(s) {
  const open = S.open === s.step;
  return `
      <span class="step">${s.label}${s.anchor ? STAR : ''}</span>
      <button class="swatch" type="button" data-edit="${s.step}" aria-expanded="${open}" aria-label="Ajuster le palier ${s.label} (${s.hex})" style="background:${s.hex};color:${s.text}"><b>${s.hex}</b><i>Aa</i></button>
      <span class="ratios">${pill(s.onWhite, 'white')}${pill(s.onBlack, 'black')}</span>
      <span class="status">${s.outOfGamut ? `<span class="pill warn tip" tabindex="0" data-tip="${esc(TIP_GAMUT)}">hors gamut</span>` : ''}${s.modified ? `<span class="pill neu tip" tabindex="0" data-tip="${esc(TIP_MOD)}">modifié</span>` : ''}<span class="exists tip" tabindex="0" data-tip="${esc(TIP_EXISTS)}" data-exists="${s.label}" style="display:none">${EXISTS}existe</span></span>`;
}
function panelHtml(s) {
  const L = Math.round(PAL.lightnessOf(s.hex) * 1000) / 10;
  return `
      <div class="panel">
        <div class="two">
          <div class="field"><label for="e-hex">Code hex</label><input class="input hex" id="e-hex" value="${s.hex}" maxlength="7" spellcheck="false" autocomplete="off"></div>
          <div class="field"><label for="e-l">Luminosité</label><input class="range" id="e-l" type="range" min="3" max="99" step="0.5" value="${L}" aria-valuetext="${L} %"></div>
        </div>
        <div class="panel-actions">
          <button class="btn ghost small" type="button" data-act="copy">Copier le hex</button>
          <button class="btn ghost small" type="button" data-act="reset" id="e-reset"${s.modified ? '' : ' disabled'}>Réinitialiser le palier</button>
          <button class="btn ghost small" type="button" data-act="close">Fermer</button>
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
    err.hidden = false; err.textContent = gen.error;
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
    `<span class="pill pass">Texte noir AA : ${stepsRange(g.steps, 'onBlack')}</span>`,
    `<span class="pill pass">Texte blanc AA : ${stepsRange(g.steps, 'onWhite')}</span>`,
    `<span class="pill neu">${g.steps[0].label} vs ${g.steps[g.steps.length - 1].label} : ${fr(Math.round(r * 100) / 100)}:1</span>`,
  ].join('');
}
function stepsRange(steps, field) { const ok = steps.filter(s => s[field] >= 4.5); return ok.length ? ok[0].label + '–' + ok[ok.length - 1].label : '—'; }

const wantTokens = () => $('#opt-tokens').checked && S.tokensAvailable;
const wantColors = () => $('#opt-colors').checked;
const wantPills = () => $('#opt-pills').checked;
function refreshBtn() {
  const t = wantTokens(), c = wantColors(), p = wantPills(), n = [t, c, p].filter(Boolean).length;
  const b = $('#tok-create');
  b.textContent = n > 1 ? 'Créer la sélection' : p ? 'Créer les pastilles' : c ? 'Ajouter aux couleurs' : 'Créer les tokens';
  b.disabled = !!S.invalid || n === 0;
}
function footInfo(msg) {
  const set = ($('#c-set').value || '').trim() || 'primitives';
  const nMod = Object.keys(S.over).length;
  $('#foot-info').innerHTML = msg || (S.gen && !S.gen.error ? `${S.gen.steps.length} teintes · ${esc(set)}${nMod ? ` · <span class="wa">${nMod} modifié${nMod > 1 ? 's' : ''}</span>` : ''}` : '');
}
function paintExists() {
  $('#scale').querySelectorAll('[data-exists]').forEach(el => { el.style.display = S.existing.has(el.dataset.exists) ? '' : 'none'; });
}
function paintLegacy() {
  const n = S.legacy.length, box = $('#legacy');
  box.hidden = !n || S.legacyHidden;
  if (n) $('#legacy-n').textContent = n + (n > 1 ? ' tokens portent' : ' token porte');
}
function renderSets(sets) {
  if (!sets) return;
  $('#sets-list').innerHTML = sets.map(s => `<option value="${esc(s.name)}">${s.colors} couleur(s)${s.active ? '' : ' — inactif'}</option>`).join('');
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
    try { document.execCommand('copy'); toast(msg); } catch (e2) { toast('⚠ Copie impossible dans ce navigateur'); }
    ta.remove();
  }
}

// ================================================================ événements : couleur de base
function setHex(h) {
  if (Object.keys(S.over).length && h !== S.hex) { S.over = {}; S.open = null; toast('Réglages manuels réinitialisés (nouvelle couleur de base)'); }
  S.hex = h; $('#c-hex').value = h; $('#c-pick').value = h.toLowerCase(); render(); checkSoon();
}
$('#c-swatch').onclick = () => $('#c-pick').click();
$('#c-pick').oninput = e => { const c = PAL.parseHex(e.target.value); if (c) setHex(PAL.toHex(c)); };
$('#c-hex').onchange = e => { const c = PAL.parseHex(e.target.value); if (!c) { e.target.value = S.hex; render(); return; } setHex(PAL.toHex(c)); };
$('#c-name').oninput = () => { S.legacyHidden = false; render(); checkSoon(); };
$('#c-set').oninput = () => footInfo();
$('#c-sel').onclick = () => safe(async () => { setHex(await call('fromSelection')); toast('Couleur reprise : ' + S.hex); });
$('#copy-css').onclick = () => S.gen && !S.gen.error && copy(':root {\n' + PAL.scaleToCssVars(S.gen) + '\n}', 'Variables CSS copiées');
$('#copy-json').onclick = () => S.gen && !S.gen.error && copy(PAL.scaleToDtcg(S.gen), 'JSON DTCG copié');

// ================================================================ événements : aperçu modifiable
function setOver(step, hex) {
  const b = baseStepOf(step);
  if (!hex || (b && b.hex === hex)) delete S.over[step]; else S.over[step] = hex;
  updateRow(step);
}
$('#scale').addEventListener('click', e => {
  const sw = e.target.closest('[data-edit]');
  if (sw) {
    const n = +sw.dataset.edit;
    S.open = S.open === n ? null : n; render();
    const again = $(`#scale [data-edit="${n}"]`); if (again) again.focus();
    return;
  }
  const act = e.target.closest('[data-act]'); if (!act || S.open == null) return;
  const n = S.open;
  if (act.dataset.act === 'copy') { const s = stepOf(n); if (s) copy(s.hex, 'Copié : ' + s.hex); }
  else if (act.dataset.act === 'reset') { delete S.over[n]; render(); const again = $(`#scale [data-edit="${n}"]`); if (again) again.focus(); }
  else if (act.dataset.act === 'close') { S.open = null; render(); const again = $(`#scale [data-edit="${n}"]`); if (again) again.focus(); }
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
  if (!c) { e.target.value = cur ? cur.hex : ''; toast('⚠ Code hex invalide'); return; }
  setOver(S.open, PAL.toHex(c));
  const L = PAL.lightnessOf(PAL.toHex(c)), r = $('#e-l'); if (r) r.value = Math.round(L * 1000) / 10;
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && S.open != null) { const n = S.open; S.open = null; render(); const again = $(`#scale [data-edit="${n}"]`); if (again) again.focus(); }
});

// ================================================================ événements : création
['#opt-tokens', '#opt-colors', '#opt-pills'].forEach(id => { $(id).onchange = refreshBtn; });
const count = (r, st) => r.results.filter(x => x.status === st).length;
const summarize = r => {
  const parts = [];
  if (count(r, 'created')) parts.push(`<span class="ok">${count(r, 'created')} créés</span>`);
  if (count(r, 'updated')) parts.push(`<span class="ok">${count(r, 'updated')} mis à jour</span>`);
  if (count(r, 'renamed')) parts.push(`<span class="ok">${count(r, 'renamed')} renommés</span>`);
  if (count(r, 'exists')) parts.push(`<span class="wa">${count(r, 'exists')} déjà présents</span>`);
  return parts.join(' · ') || 'rien à faire';
};
const fail = e => `<span class="ko">⚠ ${esc((e && e.message) || e)}</span>`;

$('#tok-create').onclick = () => safe(async () => {
  if (!S.gen || S.gen.error) throw new Error('Couleur de base invalide.');
  const doTok = wantTokens(), doCol = wantColors(), doPil = wantPills();
  if (!doTok && !doCol && !doPil) throw new Error('Cochez au moins une destination.');
  const btn = $('#tok-create'); btn.disabled = true;
  const overwrite = $('#tok-overwrite').checked;
  const nom = ($('#c-name').value || '').trim() || 'couleur';
  const steps = S.gen.steps.map(s => ({
    step: s.step, label: s.label, hex: s.hex, text: s.text,
    wRatio: fr(s.onWhite), wLevel: PAL.level(s.onWhite), bRatio: fr(s.onBlack), bLevel: PAL.level(s.onBlack),
  }));
  const lines = [];
  try {
    if (doTok) {
      try {
        const r = await call('createTokens', { setName: ($('#c-set').value || '').trim() || 'primitives', prefix: S.gen.tokenPrefix, steps, overwrite });
        call('setSetting', { key: 'setName', value: r.setName }).catch(() => {});
        call('setSetting', { key: 'prefix', value: S.gen.tokenPrefix }).catch(() => {});
        lines.push(`Tokens, set « ${esc(r.setName)} »${r.createdSet ? ' créé et activé' : ''} : ${summarize(r)}`);
        renderSets(r.sets);
        applyCheck(await call('checkTokens', { prefix: S.gen.tokenPrefix }));
      } catch (e) { lines.push('Tokens : ' + fail(e)); }
    }
    if (doCol) {
      try {
        const r2 = await call('createColors', { path: nom, steps, overwrite });
        lines.push(`Couleurs « ${esc(r2.path)} » : ${summarize(r2)}`);
      } catch (e) { lines.push('Couleurs : ' + fail(e)); }
    }
    if (doPil) {
      try {
        const r3 = await call('createPalette', { name: nom, tokenPrefix: doTok ? S.gen.tokenPrefix : '', steps, overwrite });
        lines.push(`Pastilles « ${esc(r3.board)} » : <span class="ok">${r3.components} composant${r3.components > 1 ? 's' : ''}</span>${r3.bound ? ` · <span class="ok">${r3.bound} liés aux tokens</span>` : ''}${r3.errors.length ? ` · <span class="ko">⚠ ${esc(r3.errors[0])}</span>` : ''}`);
      } catch (e) { lines.push('Pastilles : ' + fail(e)); }
    }
    footInfo(lines.join('<br>'));
    toast('Terminé : voir le détail en bas du panneau');
  } finally { refreshBtn(); }
});

// ================================================================ renommage des anciens tokens (50 -> 050)
$('#legacy-skip').onclick = () => { S.legacyHidden = true; paintLegacy(); };
$('#legacy-go').onclick = () => safe(async () => {
  const r = await call('renameLegacy', { prefix: S.gen.tokenPrefix });
  const n = st => r.results.filter(x => x.status === st).length;
  toast(`${n('renamed')} renommé(s)` + (n('conflict') ? ` · ${n('conflict')} conflit(s) ignoré(s)` : '') + (n('failed') ? ` · ${n('failed')} échec(s)` : '') + ' : ré-appliquez les tokens sur les calques liés');
  applyCheck(await call('checkTokens', { prefix: S.gen.tokenPrefix }));
});

// ================================================================ démarrage
call('init').then(r => {
  S.tokensAvailable = !!r.tokensAvailable;
  if (!S.tokensAvailable) { $('#opt-tokens').checked = false; $('#opt-tokens').disabled = true; $('#opt-colors').checked = true; }
  renderSets(r.sets);
  if (r.settings) {
    if (r.settings.setName) $('#c-set').value = r.settings.setName;
    if (r.settings.prefix && r.settings.prefix.startsWith('color.')) { const p = r.settings.prefix.slice(6); if (p && !p.includes('.')) $('#c-name').value = p; }
  }
  if (!S.tokensAvailable) footInfo('<span class="ko">⚠ Ce Penpot n\'expose pas les tokens au Plugin API : le serveur doit être mis à jour. Échelle et exports restent utilisables.</span>');
  $('#c-pick').value = S.hex.toLowerCase();
  render(); checkSoon();
}).catch(e => toast('⚠ ' + e.message));
