# Ça se dégrade

🇬🇧 [English version](README.en.md)

Plugin Penpot : à partir d'**une seule couleur de base**, génère une échelle de teintes équilibrée **050 → 900** (calcul en OKLCH), vérifie le contraste WCAG de chaque palier et crée les tokens, les couleurs de bibliothèque et les pastilles en composants.

## Ce qu'il fait

- Échelle de 10 paliers (050, 100 … 900) à partir d'une couleur hexadécimale ou de la sélection Penpot.
- Contraste WCAG de chaque palier sur blanc et sur noir (AAA ≥ 7, AA ≥ 4,5, Gros texte ≥ 3).
- Aperçu modifiable : cliquer un palier pour saisir un hexadécimal ou régler sa luminosité.
- Tokens `color.<nom>.050` … `color.<nom>.900` dans le jeu de tokens de votre choix.
- Couleurs de bibliothèque, et pastilles (composants `Palette/<nom>`) liées aux tokens.
- Export CSS (variables) et JSON au format DTCG.
- Interface en anglais ou en français (sélecteur EN/FR, mémorisé).

## Installation

Dans Penpot : **Menu principal → Plugins → Gérer les plugins**, puis coller :

```
https://smeeters.github.io/unicorn/docs/manifest.json
```

## Développement

```
npm install
npm test        # tests, build, vérification de plugin.js
npm run build   # sortie dans docs/ (GitHub Pages, branche main, dossier /docs)
```

Le build se fait en deux passes : l'interface (`index.html`, modules ES) et `src/plugin.js` seul, en script autonome sans `import`/`export` (Penpot l'exécute via un `eval` restreint).

---

Version 2.1.0
