# Lineup Overlay

Overlay Electron pour Windows : lineups Valorant. L'utilisateur parle français ; interface et commentaires en français.

## Fichiers
- `src/main.js` : fenêtres, raccourcis globaux, captures, fichiers, mises à jour
- `src/preload.js` : pont `window.api` entre l'interface et `main.js`
- `src/share.js` : export et import des lineups avec leurs images, sans dépendre d'Electron
- `src/backup.js` : sauvegarde automatique (10 dernières listes dans `sauvegardes`, listes et images dans le dossier choisi) et restauration, sans dépendre d'Electron
- `src/i18n.js` : traductions ; le texte français sert de clé (`tr('…')`), tout nouveau texte doit y avoir son anglais
- `src/theme.js` : couleurs choisies par l'utilisateur, pour le menu et les vignettes ; dans `style.css`, toujours passer par les variables
- `src/filters.js` : fenêtre des filtres (intentions) par agent, par sort et par côté
- `src/index.html`, `src/style.css`, `src/app.js` : interface, sans framework ni étape de build
- `src/callouts.js` : noms de zones de la communauté et leur position, par map ; à défaut, ceux de l'API
- `src/keys.js` : liste et règles des raccourcis, partagées avec `main.js` ; `src/options.js` : fenêtre d'options. Raccourcis, langue, couleurs, filtres et dossier de sauvegarde sont dans `settings.json`
- `src/panel.html`, `src/panel.js` : vignette affichée par-dessus le jeu (position et résultat, puis visée) ; `src/mark.js` : dessin des repères, partagé avec l'interface
- `src/map.html`, `src/map.js` : vignette de la map en jeu, affichée quand Alt est relâché seul (`watchAlt()` lit l'état d'Alt et de Tab avec `GetAsyncKeyState`, sans hook clavier) ; c'est une copie de `#map` envoyée par `mapView()` (`src/app.js`), les filtres restent dans l'interface
- `src/queue.html`, `src/queue.js` : screens en attente, en bas à gauche en mode création ; exclue des captures d'écran
- `build/icon.svg` : dessin du logo ; `build/icon.ico` (application) et `src/logo.png` (fenêtre, README) en sont tirés, avec des traits plus épais jusqu'à 48 px. Le logo de l'en-tête, dans `index.html`, suit le thème
- `src/capture.html` : fenêtre cachée qui garde le flux d'écran ouvert pour des captures instantanées
- `test/ui.test.mjs` : tests de l'interface avec une fausse `window.api` ; `test/share.test.mjs` : export et import ; `test/keys.test.mjs` : raccourcis ; `test/backup.test.mjs` : sauvegarde ; `test/i18n.test.mjs` : traductions ; `test/smoke.mjs` : démarrage de la vraie application

## Commandes
`npm start` pour lancer, `npm test` avant chaque commit. Version : `npm version patch` puis `git push --follow-tags` (GitHub Actions publie).

## Règles
- Ne jamais lire la mémoire de Valorant, y injecter du code ou simuler des entrées (Vanguard). Seules les API de fenêtres Windows sont utilisées.
- Ne pas casser les lineups existantes (`%APPDATA%\lineup-overlay\lineups.json`) : tout nouveau champ est facultatif, toute conversion garde l'ancien format lisible. Ne pas changer `userData`.
- En jeu, chaque clic compte : ne pas ajouter d'étape pour retrouver une lineup.
- Boutons : hauteur `--h` et arrondi `--r` partout.
- Pas de contenu repris de Strats.gg.

## Repères
- Lineup : `{ id, map, agent, side: 'attaque'|'défense', ab, start, via, end, images: [{url, dots}], pos, result, video, desc, shots, techs, goal, fav }`. Coordonnées sur 1024, avant rotation de la map.
- Les intentions d'origine, par agent et par sort, sont dans `GOALS` (`src/app.js`) ; celles de l'utilisateur dans `settings.json` (`goals`, sous la clé `sort|côté` ; une ancienne clé `sort` seule vaut pour les deux côtés), avec `name` (valeur enregistrée dans les lineups, ne change jamais) et `label` (texte affiché). Leurs touches vont par position : `goal:1` à `goal:9`.
- La map tourne pour mettre le spawn de son côté en bas (`rot` dans `base()`).
