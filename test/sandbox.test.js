// node test/sandbox.test.js : exécute docs/plugin.js (sortie du build) dans un Penpot simulé
// (API tokens, bibliothèque, formes), avec un eval restreint comme Penpot : aucun import/export toléré.
import fs from 'node:fs'; import path from 'node:path'; import assert from 'node:assert';
import { fileURLToPath } from 'node:url';
import * as P from '../src/core.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
let n = 0; const t = async (name, fn) => { await fn(); n++; console.log('✓', name); };

function mockPenpot(opts = {}) {
  const sets = [], colors = [], components = [], replies = []; let handler = null, applied = [];
  const shape = type => { const s = { type, children: [], x: 0, y: 0, fills: [], resize(w, h) { s.width = w; s.height = h; }, appendChild(c) { s.children.push(c); }, applyToken(tok, props) { if (opts.noApply) throw new Error('nope'); applied.push([tok.name, props]); } }; return s; };
  const mkSet = (name, active) => { const s = { name, active, tokens: [], addToken({ type, name, value }) { const tk = { type, name, value }; s.tokens.push(tk); return tk; } }; sets.push(s); return s; };
  (opts.sets || []).forEach(([name, toks]) => { const s = mkSet(name, true); toks.forEach(x => s.addToken(x)); });
  (opts.colors || []).forEach(c => colors.push(c));
  const penpot = {
    ui: { open() {}, sendMessage(m) { replies.push(m); }, onMessage(f) { handler = f; } }, on() {}, selection: [],
    localStorage: { getItem() { return null; }, setItem() {} }, viewport: { center: { x: 500, y: 300 } },
    createBoard: () => shape('board'), createRectangle: () => shape('rect'), createText: s => { const x = shape('text'); x.characters = s; return x; },
    library: { local: { colors, components,
      createColor() { const c = {}; colors.push(c); return c; },
      createComponent(shapes) { if (opts.noComponent) throw new Error('indisponible'); const c = { main: shapes[0], remove() { components.splice(components.indexOf(c), 1); } }; components.push(c); return c; },
      tokens: opts.noTokens ? undefined : { sets, addSet({ name, active }) { return mkSet(name, active); } } } },
  };
  return { penpot, sets, colors, components, replies, applied,
    async send(type, payload) { const id = replies.length + 1000 + Math.random(); await handler({ type, reqId: id, payload }); return replies.find(r => r.reqId === id); } };
}
const CODE = fs.readFileSync(path.join(__dirname, '../docs/plugin.js'), 'utf8');
const load = m => new Function('penpot', CODE)(m.penpot);
const steps = nm => P.generateScale('#2563EB', nm).steps.map(s => ({ step: s.step, label: s.label, hex: s.hex, text: s.text, wLine: 'White 5.16 AA', bLine: 'Black 4.06 Large' }));

(async () => {
  await t('tokens : color.<nom>.050 … 900 créés dans le set', async () => {
    const m = mockPenpot(); load(m);
    const r = (await m.send('createTokens', { setName: 'primitives', prefix: 'color.rubis', steps: steps('rubis') })).result;
    assert.strictEqual(r.createdSet, true);
    assert.deepStrictEqual(m.sets[0].tokens.map(x => x.name), ['050', '100', '200', '300', '400', '500', '600', '700', '800', '900'].map(x => 'color.rubis.' + x));
    assert(m.sets[0].tokens.every(x => x.type === 'color' && /^#[0-9A-F]{6}$/.test(x.value)));
    const again = (await m.send('createTokens', { setName: 'primitives', prefix: 'color.rubis', steps: steps('rubis') })).result;
    assert(again.results.every(x => x.status === 'exists') && m.sets[0].tokens.length === 10, 'idempotent');
  });
  await t('collision token/groupe refusée dans les deux sens, rien créé', async () => {
    const m = mockPenpot({ sets: [['autre', [{ type: 'color', name: 'color.rubis', value: '#000000' }]]] }); load(m);
    const r = await m.send('createTokens', { setName: 'primitives', prefix: 'color.rubis', steps: steps('rubis') });
    assert.strictEqual(r.error.code, 'NAME_COLLISION'); assert.strictEqual(r.error.vars.conflicts[0].kind, 'inGroup'); assert.strictEqual(m.sets.length, 1, 'aucun set créé');
    const m2 = mockPenpot({ sets: [['autre', [{ type: 'color', name: 'color.rubis.050.hover', value: '#000000' }]]] }); load(m2);
    assert.strictEqual((await m2.send('createTokens', { setName: 'p', prefix: 'color.rubis', steps: steps('rubis') })).error.vars.conflicts[0].kind, 'asToken');
  });
  await t('anciens noms « .50 » : détectés, renommés en « .050 », jamais écrasés', async () => {
    const m = mockPenpot({ sets: [['primitives', [{ type: 'color', name: 'color.rubis.50', value: '#111111' }, { type: 'color', name: 'color.rubis.100', value: '#222222' }, { type: 'color', name: 'color.vert.50', value: '#333333' }]]] }); load(m);
    const ck = (await m.send('checkTokens', { prefix: 'color.rubis' })).result;
    assert.deepStrictEqual(ck.existing.map(e => [e.step, e.legacy]), [['050', true], ['100', false]]);
    const r = (await m.send('renameLegacy', { prefix: 'color.rubis' })).result;
    assert.deepStrictEqual(r.results.map(x => x.status), ['renamed']);
    assert.deepStrictEqual(m.sets[0].tokens.map(x => x.name), ['color.rubis.050', 'color.rubis.100', 'color.vert.50']);
    const m2 = mockPenpot({ sets: [['p', [{ type: 'color', name: 'color.rubis.50', value: '#1' }, { type: 'color', name: 'color.rubis.050', value: '#2' }]]] }); load(m2);
    assert.strictEqual((await m2.send('renameLegacy', { prefix: 'color.rubis' })).result.results[0].status, 'conflict');
    assert.strictEqual(m2.sets[0].tokens[0].name, 'color.rubis.50', 'conflit : rien modifié');
  });
  await t('couleurs de bibliothèque : groupe = nom, nom = 050…, ancien « 50 » renommé', async () => {
    const m = mockPenpot({ colors: [{ name: '50', path: 'rubis', color: '#111111' }] }); load(m);
    const r = (await m.send('createColors', { path: 'rubis', steps: steps('rubis') })).result;
    assert.strictEqual(r.results[0].status, 'renamed'); assert.strictEqual(m.colors[0].name, '050');
    assert.strictEqual(m.colors.length, 10); assert(m.colors.every(c => c.path === 'rubis'));
  });
  await t('pastilles : planche + 10 composants « Palette/<nom> », liées aux tokens', async () => {
    const m = mockPenpot(); load(m);
    await m.send('createTokens', { setName: 'primitives', prefix: 'color.rubis', steps: steps('rubis') });
    const r = (await m.send('createPalette', { name: 'rubis', tokenPrefix: 'color.rubis', steps: steps('rubis') })).result;
    assert.strictEqual(r.components, 10); assert.strictEqual(r.bound, 10); assert.deepStrictEqual(r.errors, []);
    assert.strictEqual(m.components.length, 10); assert.strictEqual(m.components[0].path, 'Palette/rubis'); assert.strictEqual(m.components[0].name, '050');
    assert.deepStrictEqual(m.applied[0], ['color.rubis.050', ['fill']]);
    assert.strictEqual(r.board, 'Palette · rubis');
    const card = m.components[0].main; assert.strictEqual(card.children.length, 5, 'pastille + 4 textes');
    assert(card.children.every(c => c.x >= card.x && c.y >= card.y), 'positions absolues dans la carte');
    const again = await m.send('createPalette', { name: 'rubis', tokenPrefix: 'color.rubis', steps: steps('rubis') });
    assert.strictEqual(again.error.code, 'COMPONENTS_EXIST', 'refus sans « Écraser »'); assert.strictEqual(again.error.vars.path, 'Palette/rubis');
    const over = (await m.send('createPalette', { name: 'rubis', tokenPrefix: '', steps: steps('rubis'), overwrite: true })).result;
    assert.strictEqual(m.components.length, 10, 'anciens composants remplacés, pas dupliqués'); assert.strictEqual(over.bound, 0);
  });
  await t('pastilles : repli sans liaison de token ni composant', async () => {
    const m = mockPenpot({ noApply: true }); load(m);
    await m.send('createTokens', { setName: 'p', prefix: 'color.rubis', steps: steps('rubis') });
    assert.strictEqual((await m.send('createPalette', { name: 'rubis', tokenPrefix: 'color.rubis', steps: steps('rubis') })).result.bound, 0);
    const m2 = mockPenpot({ noComponent: true }); load(m2);
    const r = (await m2.send('createPalette', { name: 'x', steps: steps('x') })).result;
    assert.strictEqual(r.components, 0); assert.strictEqual(r.errors.length, 10); assert.strictEqual(r.errors[0].step, '050');
  });
  await t('API tokens absente : init le signale, les couleurs restent utilisables', async () => {
    const m = mockPenpot({ noTokens: true }); load(m);
    assert.strictEqual((await m.send('init', {})).result.tokensAvailable, false);
    assert.strictEqual((await m.send('createColors', { path: 'x', steps: steps('x') })).result.results.length, 10);
  });
  await t('plugin.js : script autonome (aucun import/export), exécutable par eval', async () => {
    assert(!/(^|[;{}\s])import[\s({]/.test(CODE) && !/(^|[;{}\s])export[\s{]/.test(CODE), 'import/export présent');
    const m = mockPenpot(); let opened = null; m.penpot.ui.open = (...a) => { opened = a; };
    (0, eval)('var penpot = globalThis.__p;'.replace('globalThis.__p', 'undefined')); // l'eval indirect ne voit pas le scope local
    globalThis.penpot = m.penpot; (0, eval)(CODE); delete globalThis.penpot;
    assert.strictEqual(opened[0], 'It Fades'); assert.strictEqual(opened[1], 'index.html');
  });
  await t('titre de la fenêtre : langue mémorisée (FR) ou anglais par défaut', async () => {
    const mk = lang => { const m = mockPenpot(); let title; m.penpot.ui.open = a => { title = a; }; m.penpot.localStorage.getItem = k => (k === 'lang' ? lang : null); load(m); return title; };
    assert.strictEqual(mk('fr'), 'Ça se dégrade'); assert.strictEqual(mk('en'), 'It Fades'); assert.strictEqual(mk(null), 'It Fades');
  });
  await t('erreurs du sandbox : codes + variables, jamais de texte', async () => {
    const m = mockPenpot({ noTokens: true }); load(m);
    assert.strictEqual((await m.send('createTokens', { setName: 'p', prefix: 'color.x', steps: steps('x') })).error.code, 'TOKENS_API_UNAVAILABLE');
    assert.strictEqual((await m.send('unknown', {})).error.code, 'UNKNOWN_ACTION');
    assert.strictEqual((await m.send('fromSelection')).error.code, 'SELECT_LAYER');
    assert.strictEqual((await m.send('createColors', { path: ' ', steps: steps('x') })).error.code, 'NO_HUE_NAME');
    const m2 = mockPenpot(); load(m2);
    assert.strictEqual((await m2.send('createTokens', { setName: 'p', prefix: 'bad prefix!', steps: steps('x') })).error.code, 'INVALID_PREFIX');
    assert.strictEqual((await m2.send('createTokens', { setName: '!!', prefix: 'color.x', steps: steps('x') })).error.code, 'INVALID_SET_NAME');
    assert.strictEqual((await m2.send('createTokens', { setName: 'p', prefix: 'color.x', steps: [] })).error.code, 'NO_SCALE');
    m2.penpot.selection = [{ fills: [], children: [] }];
    assert.strictEqual((await m2.send('fromSelection')).error.code, 'NO_SOLID_FILL');
    const m3 = mockPenpot(); m3.penpot.library.local.createComponent = undefined; load(m3);
    assert.strictEqual((await m3.send('createPalette', { name: 'x', steps: steps('x') })).error.code, 'COMPONENTS_UNAVAILABLE');
    const m4 = mockPenpot(); load(m4); m4.penpot.createText = () => { throw new Error('boom'); };
    const e4 = (await m4.send('createPalette', { name: 'x', steps: steps('x') })).error; assert.strictEqual(e4.code, 'UNEXPECTED'); assert.strictEqual(e4.vars.message, 'boom');
  });
  await t('pastilles : lignes de contraste localisées par l\'interface, posées telles quelles', async () => {
    const m = mockPenpot(); load(m);
    await m.send('createPalette', { name: 'rubis', tokenPrefix: '', steps: steps('rubis').map(s => ({ ...s, wLine: 'Blanc 5,16 AA', bLine: 'Noir 4,06 Gros' })) });
    const texts = m.components[0].main.children.filter(c => c.type === 'text').map(c => c.characters);
    assert.deepStrictEqual(texts.slice(2), ['Blanc 5,16 AA', 'Noir 4,06 Gros']);
  });
  console.log(`\n${n} tests sandbox OK`);
})().catch(e => { console.error('ÉCHEC', e); process.exit(1); });
