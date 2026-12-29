# Lineup Overlay

Overlay Electron pour Windows : lineups Valorant. L'utilisateur parle français ; interface et commentaires en français.

## Fichiers
- `src/main.js` : fenêtres, raccourcis globaux, captures, fichiers, mises à jour
- `src/preload.js` : pont `window.api` entre l'interface et `main.js`
- `src/share.js` : export et import des lineups avec leurs images, sans dépendre d'Electron
- `src/index.html`, `src/style.css`, `src/app.js` : interface, sans framework ni étape de build
- `src/capture.html` : fenêtre cachée qui garde le flux d'écran ouvert pour des captures instantanées
- `test/ui.test.mjs` : tests de l'interface avec une fausse `window.api` ; `test/share.test.mjs` : export et import ; `test/smoke.mjs` : démarrage de la vraie application

## Commandes
`npm start` pour lancer, `npm test` avant chaque commit. Version : `npm version patch` puis `git push --follow-tags` (GitHub Actions publie).

## Règles
- Ne jamais lire la mémoire de Valorant, y injecter du code ou simuler des entrées (Vanguard). Seules les API de fenêtres Windows sont utilisées.
- Ne pas casser les lineups existantes (`%APPDATA%\lineup-overlay\lineups.json`) : tout nouveau champ est facultatif, toute conversion garde l'ancien format lisible. Ne pas changer `userData`.
- En jeu, chaque clic compte : ne pas ajouter d'étape pour retrouver une lineup.
- Boutons : hauteur `--h` et arrondi `--r` partout.
- Pas de contenu repris de Strats.gg.

## Repères
- Lineup : `{ id, map, agent, side: 'attaque'|'défense', ab, start, via, end, images: [{url, dots}], pos, video, desc, shots, techs, goal, fav }`. Coordonnées sur 1024, avant rotation de la map.
- Les intentions par agent et par sort sont dans `GOALS` (`src/app.js`).
- La map tourne pour mettre le spawn de son côté en bas (`rot` dans `base()`).
