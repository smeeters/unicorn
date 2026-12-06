/* i18n — dictionnaire EN/FR, détection de la langue, nombres localisés.
 * Langue effective : préférence mémorisée > langue du navigateur > anglais.
 * Le sandbox (plugin.js) ne renvoie que des CODES d'erreur ; l'interface les traduit via `err.<CODE>`. */

export const LANGS = ['en', 'fr'];
export const DEFAULT_LANG = 'en';

const DICT = {
  en: {
    'app.title': 'It Fades',
    'lang.label': 'Language',
    'base.section': 'Base hue',
    'base.open': 'Open the color picker',
    'base.hexLabel': 'Base color (hexadecimal)',
    'base.fromSel': 'Selection',
    'base.fromSelTip': 'Use the color of the selected layer',
    'field.name': 'Hue name',
    'field.set': 'Token set',
    'opts.legend': 'Where to add the shades',
    'opts.tokens': 'Create tokens',
    'opts.colors': 'Add to library colors',
    'opts.pills': 'Create pills (components on the canvas)',
    'opts.overwrite': 'Overwrite existing',
    'legacy.msg.one': '<b>1 token</b> uses an old 2-digit name (<code>color.name.50</code>). The convention is 3 digits (<code>050</code>).',
    'legacy.msg.other': '<b>{n} tokens</b> use an old 2-digit name (<code>color.name.50</code>). The convention is 3 digits (<code>050</code>).',
    'legacy.warn': 'Penpot does not update layers already linked to the old name: after renaming, re-apply the token to those layers.',
    'legacy.rename': 'Rename to 050',
    'legacy.later': 'Later',
    'scale.aria': 'Generated scale',
    'legend': 'AAA ≥ 7 · AA ≥ 4.5 · Large ≥ 3 (text of 24 px and larger)',
    'foot.css': 'CSS',
    'foot.cssTip': 'Copy CSS variables',
    'foot.json': 'JSON',
    'foot.jsonTip': 'Copy JSON (DTCG)',
    'foot.info': '{n} shades · {set}',
    'foot.modified.one': '{n} modified',
    'foot.modified.other': '{n} modified',
    'btn.createTokens': 'Create tokens',
    'btn.createSel': 'Create selection',
    'btn.createPills': 'Create pills',
    'btn.addColors': 'Add to colors',
    'level.AAA': 'AAA',
    'level.AA': 'AA',
    'level.LARGE': 'Large',
    'level.NONE': '—',
    'tip.AAA': 'Excellent contrast (7 or more).',
    'tip.AA': 'Sufficient contrast (4.5 or more) for body text.',
    'tip.LARGE': 'Enough for large text only (24 px and larger).',
    'tip.NONE': 'Insufficient contrast (below 3): avoid for text.',
    'tip.white': 'White text: {tip}',
    'tip.black': 'Black text: {tip}',
    'tip.gamut': 'Color too vivid for a standard screen (sRGB): it was slightly softened. The hex code stays valid.',
    'tip.exists': 'A token with this name already exists in this file.',
    'tip.modified': 'Step adjusted by hand. Open it to reset.',
    'sr.white': 'White text',
    'sr.black': 'Black text',
    'pill.white': 'White',
    'pill.black': 'Black',
    'badge.gamut': 'out of gamut',
    'badge.modified': 'modified',
    'badge.exists': 'exists',
    'star.aria': 'Base hue',
    'swatch.aria': 'Adjust step {label} ({hex})',
    'panel.hex': 'Hex code',
    'panel.lightness': 'Lightness',
    'panel.copy': 'Copy hex',
    'panel.reset': 'Reset step',
    'panel.close': 'Close',
    'sum.black': 'Black text AA: {range}',
    'sum.white': 'White text AA: {range}',
    'sum.extreme': '{a} vs {b}: {ratio}:1',
    'toast.cssCopied': 'CSS variables copied',
    'toast.jsonCopied': 'DTCG JSON copied',
    'toast.hexCopied': 'Copied: {hex}',
    'toast.copyFail': 'Copy is not possible in this browser',
    'toast.fromSel': 'Color picked: {hex}',
    'toast.overridesReset': 'Manual adjustments reset (new base color)',
    'toast.hexInvalid': 'Invalid hex code',
    'toast.done': 'Done: see the details at the bottom of the panel',
    'toast.renamed': '{n} renamed',
    'toast.conflicts': '{n} conflict(s) skipped',
    'toast.failed': '{n} failed',
    'toast.reapply': 're-apply the tokens to the linked layers',
    'init.noTokensApi': 'This Penpot does not expose tokens to the Plugin API: the server needs updating. The scale and the exports remain usable.',
    'sum.created': '{n} created',
    'sum.updated': '{n} updated',
    'sum.renamed': '{n} renamed',
    'sum.exists': '{n} already present',
    'sum.none': 'nothing to do',
    'rep.tokens': 'Tokens, set “{set}”{created}: {summary}',
    'rep.setCreated': ' created and activated',
    'rep.colors': 'Colors “{path}”: {summary}',
    'rep.pills': 'Pills “{board}”: {components}{bound}',
    'rep.pills.components.one': '1 component',
    'rep.pills.components.other': '{n} components',
    'rep.pills.bound': ' · {n} linked to tokens',
    'rep.tokensErr': 'Tokens: {msg}',
    'rep.colorsErr': 'Colors: {msg}',
    'rep.pillsErr': 'Pills: {msg}',
    'rpc.timeout': 'No response from the plugin ({type}). Reload the plugin.',
    'err.INVALID_BASE': 'Invalid base color (expected #RGB or #RRGGBB).',
    'err.RESERVED_NAME': 'The name “{name}” is reserved (name, type, value, description): choose another hue name.',
    'err.NO_DESTINATION': 'Tick at least one destination.',
    'err.TOKENS_API_UNAVAILABLE': '“Tokens” API unavailable on this Penpot: update the server (tokens not exposed to the Plugin API).',
    'err.INVALID_PREFIX': 'Invalid prefix (e.g. color.brand).',
    'err.INVALID_SET_NAME': 'Invalid set name (letters, digits, . _ -).',
    'err.NO_SCALE': 'No scale to create.',
    'err.NAME_COLLISION': 'Penpot name collision (a name cannot be both a token and a group): {details}',
    'err.collision.asToken': '“{n}” would be a token while “{e}” makes it a group',
    'err.collision.inGroup': '“{e}” is already a token: “{n}” cannot be inside its group',
    'err.COLORS_API_UNAVAILABLE': '“Library colors” API unavailable on this Penpot.',
    'err.NO_HUE_NAME': 'Give the hue a name.',
    'err.COMPONENTS_UNAVAILABLE': 'Component creation is unavailable on this Penpot (missing “content:write” permission? Reinstall the plugin).',
    'err.COMPONENTS_EXIST': 'The “{path}” components already exist: tick “Overwrite existing” to replace them.',
    'err.NO_SCALE_TO_DRAW': 'No scale to draw.',
    'err.SELECT_LAYER': 'Select a colored layer.',
    'err.NO_SOLID_FILL': 'No solid fill found in the selection.',
    'err.UNKNOWN_ACTION': 'Unknown action: {type}. Reload the plugin.',
    'err.UNEXPECTED': '{message}',
  },
  fr: {
    'app.title': 'Ça se dégrade',
    'lang.label': 'Langue',
    'base.section': 'Teinte de base',
    'base.open': 'Ouvrir le sélecteur de couleur',
    'base.hexLabel': 'Couleur de base (hexadécimal)',
    'base.fromSel': 'Sélection',
    'base.fromSelTip': 'Reprendre la couleur du calque sélectionné',
    'field.name': 'Nom de la teinte',
    'field.set': 'Set de tokens',
    'opts.legend': 'Destination des nuances',
    'opts.tokens': 'Créer les tokens',
    'opts.colors': 'Ajouter aux couleurs de la bibliothèque',
    'opts.pills': 'Créer les pastilles (composants sur le canvas)',
    'opts.overwrite': 'Écraser l’existant',
    'legacy.msg.one': '<b>1 token porte</b> un ancien nom à 2 chiffres (<code>color.nom.50</code>). La convention est sur 3 chiffres (<code>050</code>).',
    'legacy.msg.other': '<b>{n} tokens portent</b> un ancien nom à 2 chiffres (<code>color.nom.50</code>). La convention est sur 3 chiffres (<code>050</code>).',
    'legacy.warn': 'Penpot ne met pas à jour les calques déjà liés à l’ancien nom : après le renommage, ré-appliquez le token sur ces calques.',
    'legacy.rename': 'Renommer en 050',
    'legacy.later': 'Plus tard',
    'scale.aria': 'Échelle générée',
    'legend': 'AAA ≥ 7 · AA ≥ 4,5 · Gros ≥ 3 (texte de 24 px et plus)',
    'foot.css': 'CSS',
    'foot.cssTip': 'Copier les variables CSS',
    'foot.json': 'JSON',
    'foot.jsonTip': 'Copier le JSON (DTCG)',
    'foot.info': '{n} teintes · {set}',
    'foot.modified.one': '{n} modifié',
    'foot.modified.other': '{n} modifiés',
    'btn.createTokens': 'Créer les tokens',
    'btn.createSel': 'Créer la sélection',
    'btn.createPills': 'Créer les pastilles',
    'btn.addColors': 'Ajouter aux couleurs',
    'level.AAA': 'AAA',
    'level.AA': 'AA',
    'level.LARGE': 'Gros',
    'level.NONE': '—',
    'tip.AAA': 'Excellent contraste (7 ou plus).',
    'tip.AA': 'Contraste suffisant (4,5 ou plus) pour du texte courant.',
    'tip.LARGE': 'Suffisant seulement pour un grand texte (24 px et plus).',
    'tip.NONE': 'Contraste insuffisant (moins de 3) : à éviter pour du texte.',
    'tip.white': 'Texte blanc : {tip}',
    'tip.black': 'Texte noir : {tip}',
    'tip.gamut': 'Couleur trop vive pour un écran standard (sRGB) : elle a été légèrement adoucie. Le code hex reste valide.',
    'tip.exists': 'Un token portant ce nom existe déjà dans ce fichier.',
    'tip.modified': 'Palier ajusté à la main. Ouvrez-le pour le réinitialiser.',
    'sr.white': 'Texte blanc',
    'sr.black': 'Texte noir',
    'pill.white': 'Blanc',
    'pill.black': 'Noir',
    'badge.gamut': 'hors gamut',
    'badge.modified': 'modifié',
    'badge.exists': 'existe',
    'star.aria': 'Teinte de base',
    'swatch.aria': 'Ajuster le palier {label} ({hex})',
    'panel.hex': 'Code hex',
    'panel.lightness': 'Luminosité',
    'panel.copy': 'Copier le hex',
    'panel.reset': 'Réinitialiser le palier',
    'panel.close': 'Fermer',
    'sum.black': 'Texte noir AA : {range}',
    'sum.white': 'Texte blanc AA : {range}',
    'sum.extreme': '{a} vs {b} : {ratio}:1',
    'toast.cssCopied': 'Variables CSS copiées',
    'toast.jsonCopied': 'JSON DTCG copié',
    'toast.hexCopied': 'Copié : {hex}',
    'toast.copyFail': 'Copie impossible dans ce navigateur',
    'toast.fromSel': 'Couleur reprise : {hex}',
    'toast.overridesReset': 'Réglages manuels réinitialisés (nouvelle couleur de base)',
    'toast.hexInvalid': 'Code hex invalide',
    'toast.done': 'Terminé : voir le détail en bas du panneau',
    'toast.renamed': '{n} renommé(s)',
    'toast.conflicts': '{n} conflit(s) ignoré(s)',
    'toast.failed': '{n} échec(s)',
    'toast.reapply': 'ré-appliquez les tokens sur les calques liés',
    'init.noTokensApi': 'Ce Penpot n’expose pas les tokens au Plugin API : le serveur doit être mis à jour. Échelle et exports restent utilisables.',
    'sum.created': '{n} créés',
    'sum.updated': '{n} mis à jour',
    'sum.renamed': '{n} renommés',
    'sum.exists': '{n} déjà présents',
    'sum.none': 'rien à faire',
    'rep.tokens': 'Tokens, set « {set} »{created} : {summary}',
    'rep.setCreated': ' créé et activé',
    'rep.colors': 'Couleurs « {path} » : {summary}',
    'rep.pills': 'Pastilles « {board} » : {components}{bound}',
    'rep.pills.components.one': '1 composant',
    'rep.pills.components.other': '{n} composants',
    'rep.pills.bound': ' · {n} liés aux tokens',
    'rep.tokensErr': 'Tokens : {msg}',
    'rep.colorsErr': 'Couleurs : {msg}',
    'rep.pillsErr': 'Pastilles : {msg}',
    'rpc.timeout': 'Pas de réponse du plugin ({type}). Rechargez le plugin.',
    'err.INVALID_BASE': 'Couleur de base invalide (attendu #RGB ou #RRGGBB).',
    'err.RESERVED_NAME': 'Le nom « {name} » est réservé (name, type, value, description) : choisissez un autre nom de teinte.',
    'err.NO_DESTINATION': 'Cochez au moins une destination.',
    'err.TOKENS_API_UNAVAILABLE': 'API « tokens » indisponible sur ce Penpot : mettez à jour le serveur (tokens non exposés au Plugin API).',
    'err.INVALID_PREFIX': 'Préfixe invalide (ex. color.brand).',
    'err.INVALID_SET_NAME': 'Nom de set invalide (lettres, chiffres, . _ -).',
    'err.NO_SCALE': 'Aucune échelle à créer.',
    'err.NAME_COLLISION': 'Collision de noms Penpot (un nom ne peut pas être à la fois token et groupe) : {details}',
    'err.collision.asToken': '« {n} » serait un token alors que « {e} » en fait un groupe',
    'err.collision.inGroup': '« {e} » est déjà un token : « {n} » ne peut pas être dans son groupe',
    'err.COLORS_API_UNAVAILABLE': 'API « couleurs de bibliothèque » indisponible sur ce Penpot.',
    'err.NO_HUE_NAME': 'Donnez un nom à la teinte.',
    'err.COMPONENTS_UNAVAILABLE': 'Création de composants indisponible sur ce Penpot (permission « content:write » manquante ? Réinstallez le plugin).',
    'err.COMPONENTS_EXIST': 'Les composants « {path} » existent déjà : cochez « Écraser l’existant » pour les remplacer.',
    'err.NO_SCALE_TO_DRAW': 'Aucune échelle à dessiner.',
    'err.SELECT_LAYER': 'Sélectionnez un calque coloré.',
    'err.NO_SOLID_FILL': 'Aucun remplissage uni trouvé dans la sélection.',
    'err.UNKNOWN_ACTION': 'Action inconnue : {type}. Rechargez le plugin.',
    'err.UNEXPECTED': '{message}',
  },
};
export { DICT };

function detectBrowserLang() {
  try {
    const langs = (typeof navigator !== 'undefined' && (navigator.languages || [navigator.language])) || [];
    for (const l of langs) {
      const base = String(l || '').slice(0, 2).toLowerCase();
      if (LANGS.includes(base)) return base;
    }
  } catch (e) { /* noop */ }
  return DEFAULT_LANG;
}

let current = null;
let activeStore = null;

/** `custom` : accesseur optionnel { get(key), set(key, value) } (ex. penpot.localStorage dans le sandbox).
 *  Sans accesseur : window.localStorage s'il est disponible. */
function makeStore(custom) {
  if (custom) return custom;
  try {
    if (typeof localStorage !== 'undefined') return { get: k => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v) };
  } catch (e) { /* noop */ }
  return { get: () => null, set: () => {} };
}

export function initLang(store) {
  activeStore = makeStore(store);
  let saved = null;
  try { saved = activeStore.get('lang'); } catch (e) { /* noop */ }
  current = LANGS.includes(saved) ? saved : detectBrowserLang();
  return current;
}
export function getLang() { return current || initLang(); }
export function setLang(lang) {
  if (!LANGS.includes(lang)) return getLang();
  current = lang;
  try { (activeStore || makeStore()).set('lang', lang); } catch (e) { /* noop */ }
  return current;
}

/** Traduction + interpolation `{var}`. Retombe sur l'anglais, puis sur la clé. */
export function t(key, vars) {
  const lang = getLang();
  let str = (DICT[lang] && DICT[lang][key]) ?? DICT.en[key] ?? key;
  if (vars) for (const k in vars) str = str.split('{' + k + '}').join(String(vars[k]));
  return str;
}
/** Pluriel : clé `<key>.one` si n === 1, sinon `<key>.other` ; `{n}` est injecté. */
export function tn(key, n, vars) { return t(key + (n === 1 ? '.one' : '.other'), Object.assign({ n }, vars)); }
/** Nombre décimal localisé : 5.16 -> « 5.16 » (EN) / « 5,16 » (FR). */
export function num(n) { const s = String(n); return getLang() === 'fr' ? s.replace('.', ',') : s; }

/** Traduit une erreur renvoyée par le sandbox ou par core.js : { code, vars }. */
export function errorText(code, vars) {
  if (code === 'NAME_COLLISION' && vars && Array.isArray(vars.conflicts))
    return t('err.NAME_COLLISION', { details: vars.conflicts.map(c => t(c.kind === 'asToken' ? 'err.collision.asToken' : 'err.collision.inGroup', c)).join(' ; ') });
  const key = 'err.' + code;
  return (DICT.en[key] ? t(key, vars) : t('err.UNEXPECTED', { message: (vars && vars.message) || code }));
}

export default { LANGS, DEFAULT_LANG, DICT, initLang, getLang, setLang, t, tn, num, errorText };
