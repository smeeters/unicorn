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
