/* Plugin sandbox — It Fades / Ça se dégrade.
 * Construit à part (vite.plugin.config.js) en script IIFE autonome : Penpot l'exécute via un eval
 * restreint, donc aucun import/export ne doit subsister dans la sortie.
 * Les erreurs sont renvoyées sous forme de CODES (+ variables) ; l'interface les traduit (i18n.js). */
import { initLang, t } from './i18n.js';

/** Erreur à code : { code, vars } est transmis tel quel à l'interface. */
class CodedError extends Error {
  constructor(code, vars) { super(code); this.code = code; this.vars = vars || {}; }
}

// Langue mémorisée (penpot.localStorage) pour le titre de la fenêtre ; l'interface la tient à jour (setSetting).
initLang({
  get: k => { try { return penpot.localStorage.getItem(k); } catch (e) { return null; } },
  set: (k, v) => { try { penpot.localStorage.setItem(k, v); } catch (e) { /* noop */ } },
});
penpot.ui.open(t('app.title'), 'index.html', { width: 520, height: 780 });

const send = (type, payload) => penpot.ui.sendMessage({ type, payload });
const pad3 = s => ('000' + String(s)).slice(-3);
const stepLabel = st => (st && st.label && /^\d{3}$/.test(String(st.label))) ? String(st.label) : pad3(st && st.step);
const validStep = st => st && /^#[0-9a-f]{6}$/i.test(String(st.hex || '')) && /^\d{2,3}$/.test(String(st.step || ''));

// ---------------------------------------------------------------- tokens
/** L'API tokens n'existe que sur les Penpot récents : échec explicite plutôt qu'un plantage obscur. */
function tokLib() {
  const t = penpot.library && penpot.library.local && penpot.library.local.tokens;
  if (!t || !Array.isArray(t.sets) || typeof t.addSet !== 'function')
    throw new CodedError('TOKENS_API_UNAVAILABLE');
  return t;
}
function setList() {
  return tokLib().sets.map(s => ({ name: s.name, active: !!s.active, colors: s.tokens.filter(t => t.type === 'color').length }));
}
const SET_OK = /^[a-z0-9][a-z0-9._-]*$/i;      // ex. primitives, modes/light, Fondation
const PREFIX_OK = /^[a-z0-9][a-z0-9.-]*$/i;    // ex. color.brand
const allTokenNames = () => { const o = []; tokLib().sets.forEach(s => s.tokens.forEach(t => o.push(t.name))); return o; };
const findToken = name => { for (const s of tokLib().sets) { const t = s.tokens.find(x => x.name === name); if (t) return t; } return null; };

/**
 * Règle « un nœud est soit un token, soit un groupe » (convention de nommage) :
 * Penpot découpe les noms sur le point ; `color.a` et `color.a.050` s'écrasent mutuellement,
 * sans erreur de l'API. On vérifie donc les deux sens de la relation de préfixe, tous sets confondus.
 */
function prefixConflicts(newNames) {
  const existing = allTokenNames(), bad = [];
  for (const n of newNames) for (const e of existing) {
    if (e === n) continue;
    if (e.startsWith(n + '.')) bad.push({ kind: 'asToken', n, e });      // n deviendrait un token alors que e en fait un groupe
    else if (n.startsWith(e + '.')) bad.push({ kind: 'inGroup', n, e }); // e est déjà un token : n ne peut pas être dans son groupe
  }
  return bad;
}

/** Tokens existants sous ce préfixe (tous sets confondus) : `color.brand.050` -> step '050'.
 *  `legacy` = ancien nom sur 2 chiffres (`color.brand.50`), à renommer. */
function checkTokens({ prefix }) {
  if (!PREFIX_OK.test(String(prefix || ''))) throw new CodedError('INVALID_PREFIX');
  const tok = tokLib(), p = prefix + '.', existing = [];
  tok.sets.forEach(s => s.tokens.forEach(t => {
    if (t.type !== 'color' || !t.name.startsWith(p)) return;
    const suf = t.name.slice(p.length);
    const legacy = /^\d{2}$/.test(suf);
    existing.push({ name: t.name, step: legacy ? pad3(suf) : suf, set: s.name, legacy });
  }));
  return { existing, sets: setList() };
}

/**
 * Crée les tokens de fondation `color.<nom>.<palier sur 3 chiffres>` dans le set choisi.
 * - set manquant -> addSet({ name, active: true }) ; set existant inactif -> set.active = true
 * - collision token/groupe -> refus explicite, rien n'est créé
 * - token existant -> mis à jour seulement si overwrite ; sinon rapport 'exists'
 */
function createTokens({ setName, prefix, steps, overwrite }) {
  if (!Array.isArray(steps) || !steps.length) throw new CodedError('NO_SCALE');
  if (!SET_OK.test(String(setName || ''))) throw new CodedError('INVALID_SET_NAME');
  if (!PREFIX_OK.test(String(prefix || ''))) throw new CodedError('INVALID_PREFIX');
  const tok = tokLib();
  const todo = steps.filter(validStep).map(st => ({ name: prefix + '.' + stepLabel(st), step: stepLabel(st), hex: String(st.hex).toUpperCase() }));
  const conflicts = prefixConflicts(todo.map(t => t.name));
  if (conflicts.length) throw new CodedError('NAME_COLLISION', { conflicts: conflicts.slice(0, 2) });
  let set = tok.sets.find(s => s.name === setName), createdSet = false;
  if (!set) { set = tok.addSet({ name: setName, active: true }); createdSet = true; }
  else if (!set.active) set.active = true;
  const results = [];
  for (const it of todo) {
    const home = tok.sets.find(s => s.tokens.some(t => t.name === it.name));
    if (home) {
      let status = 'exists';
      if (overwrite) {
        const t = home.tokens.find(x => x.name === it.name);
        try { t.value = it.hex; status = 'updated'; } catch (e) { /* noop */ }
      }
      results.push({ step: it.step, status, set: home.name });
      continue;
    }
    set.addToken({ type: 'color', name: it.name, value: it.hex });
    results.push({ step: it.step, status: 'created', set: set.name });
  }
  return { setName: set.name, createdSet, results, total: set.tokens.length, sets: setList() };
}

/** Renomme les anciens tokens `color.<nom>.50` en `color.<nom>.050`. Jamais d'écrasement. */
function renameLegacy({ prefix }) {
  if (!PREFIX_OK.test(String(prefix || ''))) throw new CodedError('INVALID_PREFIX');
  const tok = tokLib(), p = prefix + '.', names = new Set(allTokenNames()), results = [];
  tok.sets.forEach(s => s.tokens.slice().forEach(t => {
    if (t.type !== 'color' || !t.name.startsWith(p)) return;
    const suf = t.name.slice(p.length);
    if (!/^\d{2}$/.test(suf)) return;
    const from = t.name, to = p + pad3(suf);
    if (names.has(to)) { results.push({ from, to, status: 'conflict' }); return; }
    try {
      t.name = to;
      if (t.name === to) { names.delete(from); names.add(to); results.push({ from, to, status: 'renamed' }); }
      else results.push({ from, to, status: 'failed' });
    } catch (e) { results.push({ from, to, status: 'failed' }); }
  }));
  return { results, sets: setList() };
}

// ---------------------------------------------------------------- couleurs de la bibliothèque (ressources)
/** Ajoute chaque palier comme couleur de bibliothèque : groupe = nom de la teinte, nom = palier (050…900). */
function createColors({ path, steps, overwrite }) {
  const lib = penpot.library && penpot.library.local;
  if (!lib || typeof lib.createColor !== 'function')
    throw new CodedError('COLORS_API_UNAVAILABLE');
  const group = String(path || '').trim();
  if (!group) throw new CodedError('NO_HUE_NAME');
  if (!Array.isArray(steps) || !steps.length) throw new CodedError('NO_SCALE');
  const results = [];
  for (const st of steps) {
    if (!validStep(st)) continue;
    const name = stepLabel(st), oldName = String(st.step), hex = String(st.hex).toUpperCase();
    const cols = lib.colors || [];
    const found = cols.find(c => (c.path || '') === group && c.name === name);
    if (found) {
      let status = 'exists';
      if (overwrite) { try { found.color = hex; status = 'updated'; } catch (e) { /* noop */ } }
      results.push({ step: name, status });
      continue;
    }
    // ancien nom « 50 » : renommé en « 050 » (les couleurs sont liées par identifiant, rien ne casse)
    const legacy = oldName !== name ? cols.find(c => (c.path || '') === group && c.name === oldName) : null;
    if (legacy) {
      let status = 'renamed';
      try { legacy.name = name; if (overwrite) legacy.color = hex; } catch (e) { status = 'exists'; }
      results.push({ step: name, status });
      continue;
    }
    const c = lib.createColor();
    c.name = name; c.path = group; c.color = hex;
    results.push({ step: name, status: 'created' });
  }
  return { path: group, results };
}

// ---------------------------------------------------------------- pastilles : composants sur le canvas
const CARD_W = 136, CARD_H = 116, GAP = 16, PAD = 24;

function tryBind(shape, tokenName) {
  try {
    const tok = findToken(tokenName);
    if (!tok || typeof shape.applyToken !== 'function') return false;
    shape.applyToken(tok, ['fill']);
    return true;
  } catch (e) { return false; }
}

/**
 * Planche « Palette · <nom> » : une pastille par palier, chacune convertie en composant de bibliothèque
 * (chemin « Palette/<nom> », nom = palier). Le fond de la pastille est lié au token quand l'API le permet.
 * Penpot n'offre pas de méthode pour instancier un composant : les instances se posent à la main.
 */
function createPalette({ name, tokenPrefix, steps, overwrite }) {
  const lib = penpot.library && penpot.library.local;
  if (typeof penpot.createBoard !== 'function' || typeof penpot.createRectangle !== 'function' ||
      typeof penpot.createText !== 'function' || !lib || typeof lib.createComponent !== 'function')
    throw new CodedError('COMPONENTS_UNAVAILABLE');
  const group = String(name || '').trim() || 'brand';
  const compPath = 'Palette/' + group;
  const list = (steps || []).filter(validStep);
  if (!list.length) throw new CodedError('NO_SCALE_TO_DRAW');
  const old = (lib.components || []).filter(c => c.path === compPath);
  if (old.length && !overwrite) throw new CodedError('COMPONENTS_EXIST', { path: compPath });
  if (old.length) old.forEach(c => { try { c.remove(); } catch (e) { /* noop */ } });

  const center = (penpot.viewport && penpot.viewport.center) || { x: 0, y: 0 };
  const W = list.length * CARD_W + (list.length - 1) * GAP + 2 * PAD, H = CARD_H + 2 * PAD;
  const wrap = penpot.createBoard();
  wrap.name = 'Palette · ' + group;
  wrap.resize(W, H); wrap.x = Math.round(center.x - W / 2); wrap.y = Math.round(center.y - H / 2);
  wrap.fills = [{ fillColor: '#FFFFFF', fillOpacity: 1 }];

  const text = (card, str, dx, dy, size, weight, color) => {
    const t = penpot.createText(str); if (!t) return;
    t.fontSize = String(size); t.fontWeight = String(weight);
    t.fills = [{ fillColor: color, fillOpacity: 1 }];
    card.appendChild(t); t.x = card.x + dx; t.y = card.y + dy;
  };
  let components = 0, bound = 0; const errors = [];
  list.forEach((st, i) => {
    const label = stepLabel(st), hex = String(st.hex).toUpperCase();
    const ink = st.text === '#FFFFFF' ? '#FFFFFF' : '#000000';
    const card = penpot.createBoard();
    card.name = label; card.resize(CARD_W, CARD_H); card.fills = [];
    wrap.appendChild(card); card.x = wrap.x + PAD + i * (CARD_W + GAP); card.y = wrap.y + PAD;
    const sw = penpot.createRectangle();
    sw.name = 'pastille'; sw.resize(CARD_W, 64); sw.borderRadius = 10;
    sw.fills = [{ fillColor: hex, fillOpacity: 1 }];
    card.appendChild(sw); sw.x = card.x; sw.y = card.y;
    if (tokenPrefix && tryBind(sw, tokenPrefix + '.' + label)) bound++;
    text(card, label, 10, 8, 18, 700, ink);
    text(card, hex, 10, 40, 13, 400, ink);
    // lignes de contraste déjà localisées par l'interface (ex. « White 5.16 AA » / « Blanc 5,16 AA »)
    text(card, String(st.wLine || ''), 0, 72, 12, 400, '#444444');
    text(card, String(st.bLine || ''), 0, 92, 12, 400, '#444444');
    try {
      const comp = lib.createComponent([card]);
      comp.name = label; comp.path = compPath;
      components++;
    } catch (e) { errors.push({ step: label, message: String((e && e.message) || e) }); }
  });
  try { penpot.selection = [wrap]; } catch (e) { /* noop */ }
  return { board: wrap.name, count: list.length, components, bound, errors };
}

// ---------------------------------------------------------------- sélection canvas
/** Premier remplissage uni de la sélection (ou du premier descendant coloré). */
function selColor() {
  const sel = penpot.selection;
  if (!sel.length) throw new CodedError('SELECT_LAYER');
  let hex = null;
  const visit = n => {
    if (hex || n.hidden || n.visible === false) return;
    const f = Array.isArray(n.fills) ? n.fills.find(x => x.fillColor && !x.fillImage && !x.fillColorGradient) : null;
    if (f) hex = String(f.fillColor).toUpperCase();
    else (n.children || []).forEach(visit);
  };
  visit(sel[0]);
  if (!hex) throw new CodedError('NO_SOLID_FILL');
  return hex;
}

// ---------------------------------------------------------------- réglages
function getSetting(k, d) { try { const v = penpot.localStorage.getItem(k); return v == null || v === '' ? d : v; } catch (e) { return d; } }
function setSetting(k, v) { try { penpot.localStorage.setItem(k, v); } catch (e) { /* noop */ } }

// ---------------------------------------------------------------- messages
const handlers = {
  init: () => ({
    sets: (() => { try { return setList(); } catch (e) { return []; } })(),
    tokensAvailable: (() => { try { tokLib(); return true; } catch (e) { return false; } })(),
    settings: { setName: getSetting('setName', 'primitives'), prefix: getSetting('prefix', 'color.brand'), lang: getSetting('lang', '') },
  }),
  setSetting: ({ key, value }) => { setSetting(key, value); return true; },
  fromSelection: () => selColor(),
  checkTokens: (p) => checkTokens(p),
  createTokens: (p) => createTokens(p),
  renameLegacy: (p) => renameLegacy(p),
  createColors: (p) => createColors(p),
  createPalette: (p) => createPalette(p),
  close: () => { penpot.closePlugin(); return true; },
};

penpot.ui.onMessage(async (msg) => {
  if (!msg || !msg.type) return;
  if (!handlers[msg.type]) { penpot.ui.sendMessage({ type: 'reply', reqId: msg.reqId, error: { code: 'UNKNOWN_ACTION', vars: { type: String(msg.type) } } }); return; }
  try {
    const result = await handlers[msg.type](msg.payload || {});
    penpot.ui.sendMessage({ type: 'reply', reqId: msg.reqId, result });
  } catch (e) {
    const error = e instanceof CodedError ? { code: e.code, vars: e.vars } : { code: 'UNEXPECTED', vars: { message: String((e && e.message) || e) } };
    penpot.ui.sendMessage({ type: 'reply', reqId: msg.reqId, error });
  }
});

penpot.on('selectionchange', () => { try { send('selection', { count: penpot.selection.length }); } catch (e) { /* noop */ } });
