const PAL = (() => { const module = { exports: {} };
/* palette-core — maths partagees entre le sandbox et l'UI. Aucune dependance.
 * Expose via PAL (global) ou module.exports (tests Node). */
(function (root) {
  'use strict';

  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };

  function parseHex(hex) {
    if (!hex || typeof hex !== 'string') return null;
    var h = hex.trim().replace(/^#/, '');
    if (h.length === 3 || h.length === 4) h = h.split('').map(function (c) { return c + c; }).join('');
    if (!/^[0-9a-f]{6}([0-9a-f]{2})?$/i.test(h)) return null;
    var n = parseInt(h.slice(0, 6), 16);
    var a = h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1;
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255, a: a };
  }
  function toHex(c) {
    var p = function (v) { return clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0'); };
    return ('#' + p(c.r) + p(c.g) + p(c.b)).toUpperCase();
  }

  var s2l = function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  var l2s = function (v) { return 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * Math.pow(v, 1 / 2.4) - 0.055); };
  function luminance(c) { return 0.2126 * s2l(c.r) + 0.7152 * s2l(c.g) + 0.0722 * s2l(c.b); }

  function contrastRatio(fg, bg) {
    var f = (fg.a != null && fg.a < 1)
      ? { r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 }
      : fg;
    var L1 = luminance(f), L2 = luminance(bg);
    var hi = Math.max(L1, L2), lo = Math.min(L1, L2);
    return (hi + 0.05) / (lo + 0.05);
  }

  function rgbToOklab(c) {
    var r = s2l(c.r), g = s2l(c.g), b = s2l(c.b);
    var l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    var m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    var s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return {
      L: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
      a: 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
      b: 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
    };
  }
  function oklabToRgbLinear(o) {
    var l = Math.pow(o.L + 0.3963377774 * o.a + 0.2158037573 * o.b, 3);
    var m = Math.pow(o.L - 0.1055613458 * o.a - 0.0638541728 * o.b, 3);
    var s = Math.pow(o.L - 0.0894841775 * o.a - 1.2914855480 * o.b, 3);
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    ];
  }
  function rgbToOklch(c) { var o = rgbToOklab(c); return { L: o.L, C: Math.hypot(o.a, o.b), h: Math.atan2(o.b, o.a) }; }
  function oklchToRgb(L, C, h) {
    var c = Math.max(0, C);
    for (var i = 0; i < 48; i++) {
      var lin = oklabToRgbLinear({ L: L, a: c * Math.cos(h), b: c * Math.sin(h) });
      if (lin.every(function (v) { return v >= -1e-4 && v <= 1 + 1e-4; })) {
        return { r: l2s(clamp(lin[0], 0, 1)), g: l2s(clamp(lin[1], 0, 1)), b: l2s(clamp(lin[2], 0, 1)), a: 1 };
      }
      c *= 0.9;
    }
    var g = oklabToRgbLinear({ L: L, a: 0, b: 0 });
    return { r: l2s(clamp(g[0], 0, 1)), g: l2s(clamp(g[1], 0, 1)), b: l2s(clamp(g[2], 0, 1)), a: 1 };
  }

  var STEPS = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
  var LADDER = { 50: 0.968, 100: 0.930, 200: 0.862, 300: 0.775, 400: 0.678, 500: 0.580, 600: 0.505, 700: 0.428, 800: 0.352, 900: 0.275 };
  var ENVELOPE = { 50: 0.30, 100: 0.45, 200: 0.62, 300: 0.80, 400: 0.94, 500: 1.00, 600: 1.00, 700: 0.92, 800: 0.78, 900: 0.60 };
  var WHITE = { r: 255, g: 255, b: 255, a: 1 }, BLACK = { r: 0, g: 0, b: 0, a: 1 };

  function analyzeContrast(c) {
    var ow = Math.floor(contrastRatio(c, WHITE) * 100) / 100;
    var ob = Math.floor(contrastRatio(c, BLACK) * 100) / 100;
    var whiteWins = ow >= ob, best = Math.max(ow, ob);
    return {
      onWhite: ow, onBlack: ob, best: best,
      text: whiteWins ? '#FFFFFF' : '#000000',
      AA: best >= 4.5, AAA: best >= 7, ui: best >= 3
    };
  }

  /** Palier sur 3 chiffres : 50 -> '050' (convention Fondation : color.<nom>.050). */
  function label(step) { return ('000' + String(step)).slice(-3); }
  /** Niveau de conformité d'un ratio : AAA (>= 7), AA (>= 4,5), Gros (>= 3), sinon '—'. */
  function level(v) { return v >= 7 ? 'AAA' : v >= 4.5 ? 'AA' : v >= 3 ? 'Gros' : '—'; }
  /** Noms réservés par l'anatomie d'un token Tokens Studio : interdits comme segment. */
  var RESERVED = ['name', 'type', 'value', 'description'];

  var ACCENTS = { a: 'àáâãä', e: 'éèêë', i: 'îïíì', o: 'ôöòóõ', u: 'ûüùú', c: 'ç', n: 'ñ' };
  function slug(s) {
    s = String(s || '').toLowerCase();
    for (var k in ACCENTS) { ACCENTS[k].split('').forEach(function (ch) { s = s.split(ch).join(k); }); }
    s = s.replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return s || 'couleur';
  }

  function generateScale(baseHex, name) {
    var base = parseHex(baseHex);
    if (!base) return { error: 'Couleur de base invalide (attendu #RGB ou #RRGGBB).' };
    var o = rgbToOklch(base), L0 = o.L, C0 = o.C, h = o.h;
    var baseHex2 = toHex(base);
    var anchorStep = STEPS[0], bestD = Infinity;
    STEPS.forEach(function (s) { var d = Math.abs(LADDER[s] - L0); if (d < bestD) { bestD = d; anchorStep = s; } });
    var slugName = slug(name || 'couleur');
    if (RESERVED.indexOf(slugName) >= 0) return { error: 'Le nom « ' + slugName + ' » est réservé (name, type, value, description) : choisissez un autre nom de teinte.' };
    var steps = STEPS.map(function (step) {
      var L = LADDER[step], C = C0 * ENVELOPE[step], isAnchor = step === anchorStep;
      var rgb = isAnchor ? base : oklchToRgb(L, C, h);
      var hex = isAnchor ? baseHex2 : toHex(rgb);
      var a = analyzeContrast(rgb);
      var outOfGamut = false;
      if (!isAnchor && C > 1e-4) {
        var ideal = oklchNoClamp(L, C, h);
        outOfGamut = ideal == null || Math.abs(ideal.r - rgb.r) + Math.abs(ideal.g - rgb.g) + Math.abs(ideal.b - rgb.b) > 6;
      }
      return { step: step, label: label(step), hex: hex, L: Math.round(L * 1000) / 1000, anchor: isAnchor, outOfGamut: outOfGamut,
        onWhite: a.onWhite, onBlack: a.onBlack, best: a.best, text: a.text, AA: a.AA, AAA: a.AAA, ui: a.ui };
    });
    return { base: baseHex2, name: slugName, tokenPrefix: 'color.' + slugName, anchorStep: anchorStep, steps: steps };
  }
  function oklchNoClamp(L, C, h) {
    var lin = oklabToRgbLinear({ L: L, a: C * Math.cos(h), b: C * Math.sin(h) });
    if (!lin.every(function (v) { return v >= 0 && v <= 1; })) return null;
    return { r: l2s(lin[0]), g: l2s(lin[1]), b: l2s(lin[2]) };
  }

  function scaleToCssVars(scale) {
    return scale.steps.map(function (s) { return '  --' + scale.tokenPrefix.replace(/\./g, '-') + '-' + s.label + ': ' + s.hex + ';'; }).join('\n');
  }
  /** DTCG : { color: { <nom>: { "050": { $type, $value } ... } } }. Chaîne construite à la main :
   *  un objet JS réordonnerait les clés entières (100..900) avant "050". */
  function scaleToDtcg(scale) {
    var parts = scale.tokenPrefix.split('.');           // ['color', '<nom>']
    var leaf = scale.steps.map(function (s) {
      return '      ' + JSON.stringify(s.label) + ': { "$type": "color", "$value": ' + JSON.stringify(s.hex) + ' }';
    }).join(',\n');
    return '{\n  ' + JSON.stringify(parts[0]) + ': {\n    ' + JSON.stringify(parts[1]) + ': {\n' + leaf + '\n    }\n  }\n}';
  }

  /** Luminosité OKLab (0-1) d'un hex. */
  function lightnessOf(hex) { var c = parseHex(hex); return c ? rgbToOklch(c).L : null; }
  /** Même teinte et même chroma que `refHex`, luminosité remplacée (bornée à 0,03-0,99). */
  function withLightness(refHex, L) {
    var c = parseHex(refHex); if (!c) return null;
    var o = rgbToOklch(c);
    return toHex(oklchToRgb(clamp(L, 0.03, 0.99), o.C, o.h));
  }
  /** Copie de l'échelle où certains paliers sont remplacés à la main : { 300: '#AABBCC' }. */
  function withOverrides(scale, over) {
    if (!scale || scale.error || !over) return scale;
    var out = {};
    for (var k in scale) out[k] = scale[k];
    out.steps = scale.steps.map(function (s) {
      var h = over[s.step], c = h && parseHex(h);
      if (!c || toHex(c) === s.hex) return s;
      var a = analyzeContrast(c), n = {};
      for (var k2 in s) n[k2] = s[k2];
      n.hex = toHex(c); n.text = a.text; n.onWhite = a.onWhite; n.onBlack = a.onBlack; n.best = a.best;
      n.AA = a.AA; n.AAA = a.AAA; n.ui = a.ui; n.outOfGamut = false; n.modified = true;
      return n;
    });
    return out;
  }

  var api = {
    parseHex: parseHex, toHex: toHex, luminance: luminance, contrastRatio: contrastRatio,
    rgbToOklab: rgbToOklab, rgbToOklch: rgbToOklch, oklchToRgb: oklchToRgb,
    analyzeContrast: analyzeContrast, slug: slug, generateScale: generateScale,
    scaleToCssVars: scaleToCssVars, scaleToDtcg: scaleToDtcg, STEPS: STEPS,
    label: label, level: level, RESERVED: RESERVED, lightnessOf: lightnessOf, withLightness: withLightness, withOverrides: withOverrides
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PAL = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

return module.exports; })();
/* Plugin sandbox — Générateur de palettes pour Penpot.
 * Concaténé après core.js par build.js -> dist/plugin.js. `PAL` est global. */
'use strict';

penpot.ui.open('Ça se dégrade', 'index.html', { width: 520, height: 780 });

const send = (type, payload) => penpot.ui.sendMessage({ type, payload });
const pad3 = s => ('000' + String(s)).slice(-3);
const stepLabel = st => (st && st.label && /^\d{3}$/.test(String(st.label))) ? String(st.label) : pad3(st && st.step);
const validStep = st => st && /^#[0-9a-f]{6}$/i.test(String(st.hex || '')) && /^\d{2,3}$/.test(String(st.step || ''));

// ---------------------------------------------------------------- tokens
/** L'API tokens n'existe que sur les Penpot récents : échec explicite plutôt qu'un plantage obscur. */
function tokLib() {
  const t = penpot.library && penpot.library.local && penpot.library.local.tokens;
  if (!t || !Array.isArray(t.sets) || typeof t.addSet !== 'function')
    throw new Error("API « tokens » indisponible sur ce Penpot : mettez à jour le serveur (tokens non exposés au Plugin API).");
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
    if (e.startsWith(n + '.')) bad.push(`« ${n} » serait un token alors que « ${e} » en fait un groupe`);
    else if (n.startsWith(e + '.')) bad.push(`« ${e} » est déjà un token : « ${n} » ne peut pas être dans son groupe`);
  }
  return bad;
}

/** Tokens existants sous ce préfixe (tous sets confondus) : `color.brand.050` -> step '050'.
 *  `legacy` = ancien nom sur 2 chiffres (`color.brand.50`), à renommer. */
function checkTokens({ prefix }) {
  if (!PREFIX_OK.test(String(prefix || ''))) throw new Error('Préfixe invalide (ex. color.brand).');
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
  if (!Array.isArray(steps) || !steps.length) throw new Error('Aucune échelle à créer.');
  if (!SET_OK.test(String(setName || ''))) throw new Error('Nom de set invalide (lettres, chiffres, . _ -).');
  if (!PREFIX_OK.test(String(prefix || ''))) throw new Error('Préfixe invalide (ex. color.brand).');
  const tok = tokLib();
  const todo = steps.filter(validStep).map(st => ({ name: prefix + '.' + stepLabel(st), step: stepLabel(st), hex: String(st.hex).toUpperCase() }));
  const conflicts = prefixConflicts(todo.map(t => t.name));
  if (conflicts.length) throw new Error('Collision de noms Penpot (un nom ne peut pas être à la fois token et groupe) : ' + conflicts.slice(0, 2).join(' ; '));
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
  if (!PREFIX_OK.test(String(prefix || ''))) throw new Error('Préfixe invalide (ex. color.brand).');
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
    throw new Error("API « couleurs de bibliothèque » indisponible sur ce Penpot.");
  const group = String(path || '').trim();
  if (!group) throw new Error('Donnez un nom à la teinte.');
  if (!Array.isArray(steps) || !steps.length) throw new Error('Aucune échelle à créer.');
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
    throw new Error('Création de composants indisponible sur ce Penpot (permission « content:write » manquante ? réinstallez le plugin).');
  const group = String(name || '').trim() || 'couleur';
  const compPath = 'Palette/' + group;
  const list = (steps || []).filter(validStep);
  if (!list.length) throw new Error('Aucune échelle à dessiner.');
  const old = (lib.components || []).filter(c => c.path === compPath);
  if (old.length && !overwrite) throw new Error(`Les composants « ${compPath} » existent déjà : cochez « Écraser l'existant » pour les remplacer.`);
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
    text(card, 'Blanc ' + st.wRatio + ' ' + st.wLevel, 0, 72, 12, 400, '#444444');
    text(card, 'Noir ' + st.bRatio + ' ' + st.bLevel, 0, 92, 12, 400, '#444444');
    try {
      const comp = lib.createComponent([card]);
      comp.name = label; comp.path = compPath;
      components++;
    } catch (e) { errors.push(label + ' : ' + String((e && e.message) || e)); }
  });
  try { penpot.selection = [wrap]; } catch (e) { /* noop */ }
  return { board: wrap.name, count: list.length, components, bound, errors };
}

// ---------------------------------------------------------------- sélection canvas
/** Premier remplissage uni de la sélection (ou du premier descendant coloré). */
function selColor() {
  const sel = penpot.selection;
  if (!sel.length) throw new Error('Sélectionnez un calque coloré.');
  let hex = null;
  const visit = n => {
    if (hex || n.hidden || n.visible === false) return;
    const f = Array.isArray(n.fills) ? n.fills.find(x => x.fillColor && !x.fillImage && !x.fillColorGradient) : null;
    if (f) hex = String(f.fillColor).toUpperCase();
    else (n.children || []).forEach(visit);
  };
  visit(sel[0]);
  if (!hex) throw new Error('Aucun remplissage uni trouvé dans la sélection.');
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
    settings: { setName: getSetting('setName', 'primitives'), prefix: getSetting('prefix', 'color.brand') },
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
  if (!handlers[msg.type]) { penpot.ui.sendMessage({ type: 'reply', reqId: msg.reqId, error: `Action inconnue : ${msg.type}. Rechargez le plugin.` }); return; }
  try {
    const result = await handlers[msg.type](msg.payload || {});
    penpot.ui.sendMessage({ type: 'reply', reqId: msg.reqId, result });
  } catch (e) {
    penpot.ui.sendMessage({ type: 'reply', reqId: msg.reqId, error: String((e && e.message) || e) });
  }
});

penpot.on('selectionchange', () => { try { send('selection', { count: penpot.selection.length }); } catch (e) { /* noop */ } });
