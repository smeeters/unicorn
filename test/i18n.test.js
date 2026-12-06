// node test/i18n.test.js : dictionnaire EN/FR, détection, nombres localisés, codes d'erreur, couverture des clés
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DICT, LANGS, DEFAULT_LANG, initLang, getLang, setLang, t, tn, num, errorText } from '../src/i18n.js';
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let n = 0; const test = (name, fn) => { fn(); n++; console.log('✓', name); };
const store = (init = {}) => { const m = { ...init }; return { get: k => (k in m ? m[k] : null), set: (k, v) => { m[k] = v; }, m }; };

test('anglais par défaut ; EN et FR ont exactement les mêmes clés', () => {
  assert.strictEqual(DEFAULT_LANG, 'en'); assert.deepStrictEqual(LANGS, ['en', 'fr']);
  const en = Object.keys(DICT.en).sort(), fr = Object.keys(DICT.fr).sort();
  assert.deepStrictEqual(fr.filter(k => !en.includes(k)), [], 'clés FR sans EN');
  assert.deepStrictEqual(en.filter(k => !fr.includes(k)), [], 'clés EN sans FR');
});
test('mêmes variables {x} dans les deux langues pour chaque clé', () => {
  const vars = s => [...s.matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(',');
  for (const k of Object.keys(DICT.en)) assert.strictEqual(vars(DICT.fr[k]), vars(DICT.en[k]), k);
});
test('toutes les clés utilisées dans le code et dans index.html existent', () => {
  const files = ['src/main.js', 'src/plugin.js', 'index.html'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
  const used = new Set();
  for (const m of files.matchAll(/\b(?:t|tn)\(\s*'([\w.]+)'/g)) used.add(m[1]);
  for (const m of files.matchAll(/data-i18n(?:-title|-aria)?="([\w.]+)"/g)) used.add(m[1]);
  const missing = [...used].filter(k => !k.endsWith('.') && !DICT.en[k] && !DICT.en[k + '.one']);
  assert.deepStrictEqual(missing, []);
  assert(used.size > 40, 'clés trouvées : ' + used.size);
});
test('clés dynamiques : tip.*, level.*, sum.*, err.* (codes du sandbox et de core)', () => {
  for (const k of ['AAA', 'AA', 'LARGE', 'NONE']) { assert(DICT.en['tip.' + k] && DICT.fr['level.' + k]); }
  for (const s of ['created', 'updated', 'renamed', 'exists']) assert(DICT.en['sum.' + s]);
  const src = fs.readFileSync(path.join(root, 'src/plugin.js'), 'utf8') + fs.readFileSync(path.join(root, 'src/core.js'), 'utf8');
  const codes = new Set([...src.matchAll(/(?:CodedError\(|error: |code: )'([A-Z_]+)'/g)].map(m => m[1]));
  assert(codes.size >= 12, 'codes trouvés : ' + [...codes].join(','));
  for (const c of codes) assert(DICT.en['err.' + c] && DICT.fr['err.' + c], 'traduction manquante pour ' + c);
});
test('détection : préférence mémorisée > navigateur > anglais', () => {
  const nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const setNav = langs => Object.defineProperty(globalThis, 'navigator', { value: { languages: langs }, configurable: true });
  setNav(['fr-FR', 'en-US']); assert.strictEqual(initLang(store()), 'fr');
  setNav(['de-DE', 'fr-CA']); assert.strictEqual(initLang(store()), 'fr', 'première langue supportée');
  setNav(['de-DE']); assert.strictEqual(initLang(store()), 'en');
  setNav(['fr']); assert.strictEqual(initLang(store({ lang: 'en' })), 'en', 'la préférence gagne');
  setNav(['en']); assert.strictEqual(initLang(store({ lang: 'fr' })), 'fr');
  setNav(['en']); assert.strictEqual(initLang(store({ lang: 'xx' })), 'en', 'valeur inconnue ignorée');
  if (nav) Object.defineProperty(globalThis, 'navigator', nav); else delete globalThis.navigator;
});
test('sélecteur : setLang mémorise, ignore une langue inconnue', () => {
  const st = store(); initLang(st);
  setLang('fr'); assert.strictEqual(getLang(), 'fr'); assert.strictEqual(st.m.lang, 'fr');
  setLang('de'); assert.strictEqual(getLang(), 'fr'); setLang('en'); assert.strictEqual(st.m.lang, 'en');
});
test('t() : traduction, interpolation, repli sur l\'anglais puis sur la clé', () => {
  initLang(store({ lang: 'en' })); assert.strictEqual(t('app.title'), 'It Fades'); assert.strictEqual(t('toast.hexCopied', { hex: '#FFF' }), 'Copied: #FFF');
  setLang('fr'); assert.strictEqual(t('app.title'), 'Ça se dégrade'); assert.strictEqual(t('toast.hexCopied', { hex: '#FFF' }), 'Copié : #FFF');
  assert.strictEqual(t('cle.inconnue'), 'cle.inconnue');
});
test('pluriels : tn()', () => {
  setLang('en'); assert.strictEqual(tn('rep.pills.components', 1), '1 component'); assert.strictEqual(tn('rep.pills.components', 10), '10 components');
  setLang('fr'); assert.strictEqual(tn('foot.modified', 1), '1 modifié'); assert.strictEqual(tn('foot.modified', 3), '3 modifiés');
  assert(tn('legacy.msg', 1).includes('<b>1 token porte</b>')); assert(tn('legacy.msg', 2).includes('<b>2 tokens portent</b>'));
});
test('nombres localisés : 5.16 -> « 5.16 » (EN) / « 5,16 » (FR)', () => {
  setLang('en'); assert.strictEqual(num(5.16), '5.16'); assert.strictEqual(num(21), '21'); assert.strictEqual(num(13.45), '13.45');
  setLang('fr'); assert.strictEqual(num(5.16), '5,16'); assert.strictEqual(num(7.1), '7,1'); assert.strictEqual(num(21), '21');
});
test('codes d\'erreur traduits, y compris les collisions détaillées', () => {
  setLang('en');
  assert.strictEqual(errorText('INVALID_BASE'), 'Invalid base color (expected #RGB or #RRGGBB).');
  assert(errorText('RESERVED_NAME', { name: 'value' }).includes('“value” is reserved'));
  const col = { conflicts: [{ kind: 'asToken', n: 'color.a', e: 'color.a.050' }, { kind: 'inGroup', n: 'color.b.050', e: 'color.b' }] };
  assert(errorText('NAME_COLLISION', col).includes('“color.a” would be a token while “color.a.050” makes it a group'));
  setLang('fr');
  assert(errorText('NAME_COLLISION', col).includes('« color.b » est déjà un token : « color.b.050 » ne peut pas être dans son groupe'));
  assert(errorText('COMPONENTS_EXIST', { path: 'Palette/x' }).includes('« Palette/x »'));
  assert.strictEqual(errorText('UNEXPECTED', { message: 'boom' }), 'boom'); assert.strictEqual(errorText('CODE_BIZARRE'), 'CODE_BIZARRE');
});
console.log(`\n${n} tests i18n OK`);
