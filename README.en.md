# It Fades

🇫🇷 [Version française](README.md)

Penpot plugin: from **a single base color**, generates a balanced **050 → 900** color scale (computed in OKLCH), checks the WCAG contrast of each shade, and creates tokens, library colors and swatch components.

## What it does

- 10-step scale (050, 100 … 900) from a hex color or the current Penpot selection.
- WCAG contrast of every shade on white and on black (AAA ≥ 7, AA ≥ 4.5, Large text ≥ 3).
- Editable preview: click a shade to type a hex value or adjust its lightness.
- Tokens `color.<name>.050` … `color.<name>.900` in the token set of your choice.
- Library colors, and swatch pills (components `Palette/<name>`) bound to the tokens.
- CSS (variables) and DTCG JSON export.
- English or French interface (EN/FR switch, remembered).

## Installation

In Penpot: **Main menu → Plugins → Manage plugins**, then paste:

```
https://smeeters.github.io/unicorn/docs/manifest.json
```

## Development

```
npm install
npm test        # tests, build, plugin.js check
npm run build   # output in docs/ (GitHub Pages, main branch, /docs folder)
```

The build runs in two passes: the interface (`index.html`, ES modules) and `src/plugin.js` alone, as a standalone script with no `import`/`export` (Penpot runs it through a restricted `eval`).

---

Version 2.1.0
