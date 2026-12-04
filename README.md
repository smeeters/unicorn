# Ça se dégrade — générateur de palettes pour Penpot

Génère une échelle de teintes **050 → 900** depuis une couleur de base (OKLCH), affiche les
contrastes WCAG, crée les tokens, les couleurs de bibliothèque et des pastilles en composants,
exporte en JSON DTCG. Interface en français, aucun service externe.

Le plugin est distribué **uniquement via GitHub Pages** (voir `INSTALLATION-GITHUB.md`).

## Fonctions
- Paliers équilibrés en OKLCH ; le palier le plus proche reçoit exactement la couleur saisie (★) ; « hors gamut » si adoucie.
- Ratio de contraste contre blanc et noir, pastille AAA (≥ 7) / AA (≥ 4,5) / Gros (≥ 3) / — .
- Tokens `color.<nom>.050 … 900` (convention de nommage Fondation). Noms réservés refusés, collisions token/groupe détectées avant création, set créé activé.
- Anciens tokens `color.<nom>.50` : bandeau d'avertissement + renommage en `050` à la demande (Penpot ne met pas à jour les calques liés : ré-appliquer le token).
- Option couleurs de bibliothèque ; option pastilles (planche « Palette · nom », composants `Palette/<nom>`, liés aux tokens si l'API le permet).
- Aperçu modifiable : clic sur un palier → hex ou curseur de luminosité, réinitialisation ; pris en compte dans création et exports. Changer la couleur de base remet les réglages à zéro.
- Exports : JSON DTCG (`{ color: { nom: { "050": … } } }`) et variables CSS.

## Permissions
`content:read`, `content:write`, `library:write`, `allow:localstorage`.

## Développement
- `node build.js` → régénère `dist/` (ce dossier est publié par GitHub Pages)
- `npm test` → tests du calcul et du plugin (Penpot simulé)

## Limites
- API tokens : Penpot ≥ 2.14. Sans elle, échelle et exports restent utilisables.
- Pas d'API pour poser une instance de composant : les pastilles se glissent depuis la bibliothèque.
- Liaison pastille → token (`applyToken`) et création des composants : à confirmer dans Penpot réel.

## Polices
Atkinson Hyperlegible et Jersey 10, licence SIL OFL (voir `src/fonts/`).
