import { defineConfig } from 'vite';

// GitHub Pages sert ce dépôt depuis le dossier docs/ de la branche main
// (https://smeeters.github.io/unicorn/manifest.json) : la sortie du build
// doit donc atterrir là, avec manifest.json, icon.png, polices et .nojekyll
// recopiés tels quels depuis public/ (comportement par défaut de Vite).
//
// Cette configuration ne construit QUE l'interface (index.html, chargée dans une
// iframe : les modules ES y sont supportés). Le code sandbox (src/plugin.js) est
// construit à part par vite.plugin.config.js : Penpot l'exécute via un eval
// restreint qui refuse tout `import`/`export` — il doit être un script autonome.
export default defineConfig({
  base: './',
  build: {
    outDir: 'docs',
    emptyOutDir: true,
    rolldownOptions: {
      input: { index: './index.html' },
      output: { entryFileNames: '[name].js' },
    },
  },
});
