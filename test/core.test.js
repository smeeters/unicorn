// node test/core.test.js
import * as P from '../src/core.js';
import assert from 'node:assert';
const near = (a, b, e = 0.01, m) => assert(Math.abs(a - b) <= e, `${m || ''} attendu ${b}, obtenu ${a}`);
let n = 0; const t = (name, fn) => { fn(); n++; console.log('✓', name); };

t('WCAG : noir/blanc = 21', () => near(P.contrastRatio(P.parseHex('#000'), P.parseHex('#fff')), 21));
t('WCAG : #767676/#fff ≈ 4.54 (AA)', () => assert(P.contrastRatio(P.parseHex('#767676'), P.parseHex('#fff')) >= 4.5));
t('oklch : aller-retour stable', () => {
  const c = P.parseHex('#2563EB'); const o = P.rgbToOklch(c);
  const back = P.oklchToRgb(o.L, o.C, o.h);
  assert(Math.abs(back.r - c.r) <= 1 && Math.abs(back.g - c.g) <= 1 && Math.abs(back.b - c.b) <= 1);
});

t('échelle : 10 paliers 50→900, hex valides', () => {
  const s = P.generateScale('#2563EB', 'Bleu');
  assert(!s.error); assert.strictEqual(s.steps.length, 10);
  assert.deepStrictEqual(s.steps.map(x => x.step), [50, 100, 200, 300, 400, 500, 600, 700, 800, 900]);
  s.steps.forEach(x => assert(/^#[0-9A-F]{6}$/.test(x.hex), x.hex));
});
t('échelle : la couleur de base réapparaît exactement à la palier ancre', () => {
  const s = P.generateScale('#2563EB');
  const anchors = s.steps.filter(x => x.anchor);
  assert.strictEqual(anchors.length, 1);
  assert.strictEqual(anchors[0].hex, '#2563EB');
});
t('échelle : luminance strictement décroissante 50 → 900', () => {
  const s = P.generateScale('#E53935');
  for (let i = 1; i < s.steps.length; i++)
    assert(P.luminance(P.parseHex(s.steps[i].hex)) < P.luminance(P.parseHex(s.steps[i - 1].hex)), 'inversion à ' + s.steps[i].step);
});
t('échelle : contraste 50-vs-900 ≥ 12', () => {
  const s = P.generateScale('#2563EB');
  const r = P.contrastRatio(P.parseHex(s.steps[0].hex), P.parseHex(s.steps[9].hex));
  assert(r >= 12, 'obtenu ' + r.toFixed(2));
});
t('échelle : teinte conservée (rouge reste rouge, hue ±12°)', () => {
  const s = P.generateScale('#D32F2F');
  const h0 = P.rgbToOklch(P.parseHex('#D32F2F')).h;
  s.steps.forEach(x => { const d = Math.abs(((P.rgbToOklch(P.parseHex(x.hex)).h - h0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI); assert(d < 0.21, x.step + ' hue=' + d); });
});
t('échelle : gris = neutre', () => {
  const s = P.generateScale('#808080');
  s.steps.forEach(x => { const c = P.parseHex(x.hex); assert(Math.max(c.r, c.g, c.b) - Math.min(c.r, c.g, c.b) < 10, x.step); });
});
t('échelle : hors gamut signalé sur un bleu saturé extrême', () => {
  const s = P.generateScale('#0000FF');
  assert(s.steps.some(x => x.outOfGamut));
});
t('contraste par palier : 50 texte noir AAA, 900 texte blanc AAA, 500 AA minimum', () => {
  const s = P.generateScale('#2563EB');
  const st = Object.fromEntries(s.steps.map(x => [x.step, x]));
  assert(st[50].AAA && st[50].text === '#000000');
  assert(st[900].AAA && st[900].text === '#FFFFFF');
  assert(st[500].AA && st[500].ui);
});
t('couleur invalide = erreur propre', () => {
  assert.strictEqual(P.generateScale('pasune couleur').error, 'INVALID_BASE');
  assert.strictEqual(P.generateScale('').error, 'INVALID_BASE');
});
t('slug : accents, espaces, majuscules', () => {
  assert.strictEqual(P.slug('Bleu  Énergique !'), 'bleu-energique');
  assert.strictEqual(P.slug(''), 'brand');
});
t('paliers sur 3 chiffres : 050 … 900', () => {
  const s = P.generateScale('#2563EB', 'brand');
  assert.deepStrictEqual(s.steps.map(x => x.label), ['050', '100', '200', '300', '400', '500', '600', '700', '800', '900']);
  assert.strictEqual(s.tokenPrefix, 'color.brand');
});
t('exports : CSS vars (palier sur 3 chiffres)', () => {
  const s = P.generateScale('#2563EB', 'brand');
  const css = P.scaleToCssVars(s);
  assert(css.includes('--color-brand-050: ') && css.includes('--color-brand-500: #2563EB;') && css.split('\n').length === 10, css);
});
t('DTCG : { color: { nom: { "050": ... } } }, ordre 050 puis 100…900, JSON valide', () => {
  const s = P.generateScale('#2563EB', 'brand');
  const txt = P.scaleToDtcg(s), dtcg = JSON.parse(txt);
  assert.deepStrictEqual(Object.keys(dtcg), ['color']);
  assert.deepStrictEqual(Object.keys(dtcg.color), ['brand']);
  assert.strictEqual(dtcg.color.brand['500'].$value, '#2563EB');
  assert.strictEqual(dtcg.color.brand['050'].$type, 'color');
  assert(txt.indexOf('"050"') < txt.indexOf('"100"') && txt.indexOf('"100"') < txt.indexOf('"900"'), 'ordre des clés');
  assert(!txt.includes('color.brand'), 'aucun point dans un nom de groupe');
});
t('nom de teinte réservé (name, type, value, description) refusé', () => {
  ['name', 'Type', 'VALUE', 'description'].forEach(n => assert.strictEqual(P.generateScale('#2563EB', n).error, 'RESERVED_NAME', n));
  assert.strictEqual(P.generateScale('#2563EB', 'Value').name, 'value');
  assert(!P.generateScale('#2563EB', 'valeur').error);
});
t('level : AAA / AA / LARGE / NONE (codes)', () => {
  assert.deepStrictEqual([7, 6.9, 4.5, 4.49, 3, 2.99].map(P.level), ['AAA', 'AA', 'AA', 'LARGE', 'LARGE', 'NONE']);
});
t('withLightness : même teinte, luminosité demandée', () => {
  const ref = P.generateScale('#2563EB').steps[3].hex;
  const h = P.withLightness(ref, 0.5);
  near(P.lightnessOf(h), 0.5, 0.02, 'L');
  const h0 = P.rgbToOklch(P.parseHex(ref)).h, h1 = P.rgbToOklch(P.parseHex(h)).h;
  assert(Math.abs(h0 - h1) < 0.1, 'teinte conservée');
  near(P.lightnessOf(P.withLightness(ref, 5)), 0.99, 0.03, 'borne haute');
});
t('withOverrides : palier ajusté, contraste recalculé, original intact', () => {
  const s = P.generateScale('#2563EB'), before = JSON.stringify(s);
  const o = P.withOverrides(s, { 300: '#000000', 500: s.steps[5].hex });
  const st = o.steps.find(x => x.step === 300);
  assert.strictEqual(st.hex, '#000000'); assert(st.modified); assert.strictEqual(st.onWhite, 21); assert.strictEqual(st.text, '#FFFFFF');
  assert(!o.steps.find(x => x.step === 500).modified, 'surcharge identique ignorée');
  assert.strictEqual(JSON.stringify(s), before, 'échelle d\'origine non modifiée');
  assert.strictEqual(P.withOverrides(s, { 300: 'nimporte' }).steps[3].hex, s.steps[3].hex);
});
console.log(`\n${n} tests OK`);
