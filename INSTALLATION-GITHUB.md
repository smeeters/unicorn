# Installation via GitHub Pages

Dépôt : `smeeters/unicorn` (public). Lien du plugin :
`https://smeeters.github.io/unicorn/dist/manifest.json`

## Mettre à jour le dépôt
- [ ] Sur GitHub, supprimer les anciens fichiers devenus inutiles : dossier `docker`, `INSTALLATION-DOCKER.md`, `serve.js`
      (ouvrir le fichier → icône corbeille → Commit changes ; pour un dossier, ouvrir chaque fichier)
- [ ] Décompresser le zip sur le Mac
- [ ] Dans le dépôt : **Add file → Upload files**, glisser **le contenu** du dossier décompressé (dossiers `dist`, `src`, `test` et fichiers), **Commit changes**
- [ ] Vérifier que le fichier `.nojekyll` existe à la racine (sinon : Add file → Create new file → nom `.nojekyll` → Commit)
- [ ] Settings → Pages : Deploy from a branch, `main`, `/ (root)`
- [ ] Attendre ~1 minute (onglet Actions : coche verte)
- [ ] Contrôle : ouvrir `https://smeeters.github.io/unicorn/dist/manifest.json` → du texte JSON doit s'afficher

## Installer dans Penpot
- [ ] Si une ancienne version est installée : la désinstaller, puis recharger la page (Cmd+Maj+R)
- [ ] Menu Plugins → Installer un plugin → coller le lien ci-dessus
- [ ] Accepter les permissions (4)
