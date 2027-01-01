# Lineup Overlay

Overlay Electron pour Windows : lineups Valorant. L'utilisateur parle français ; interface et commentaires en français.

## Fichiers
TypeScript strict, assemblé par esbuild (`scripts/build.mjs`) dans `out/`, jamais versionné. Sans framework.
- `src/main/` : `main.ts` (fenêtres, raccourcis globaux, captures, fichiers, mises à jour), `win32.ts` (appels à user32), `share.ts` (export et import) et `backup.ts` (10 dernières listes dans `sauvegardes`, listes et images dans le dossier choisi, restauration), ces deux derniers sans dépendre d'Electron
- `src/preload/` : `preload.ts`, pont `window.api` ; `capture-preload.ts`, celui de la fenêtre de capture. Aucune page n'a accès à Node : tout passe par eux
- `src/shared/` : `types.ts` (lineups, réglages, échanges) ; `keys.ts`, liste et règles des raccourcis ; `i18n.ts`, traductions : le texte français sert de clé (`tr('…')`), tout nouveau texte doit y avoir son anglais
- `src/ui/`, page principale (`index.html`, `style.css`), démarrée par `index.ts` qui appelle chaque `initX()` :
  - `state.ts` : état partagé (`state`), filtres de la map (`S`), choix retenus (`prefs`) ; `goals.ts` : intentions d'origine (`GOALS`) et de l'utilisateur ; `dom.ts` : `$`, `$$`, `make`
  - `svg.ts` : dessin de la map ; `map.ts` : accueil (`render`, `reset`) ; `map-input.ts` : souris et Échap ; `shortcuts.ts` : filtres, touches et `mapView()` ; `picker.ts` : choix de map et d'agent
  - `viewer.ts` : lineup ouverte et tri rapide ; `editor.ts` : formulaire et enregistrement ; `shot-editor.ts` : images et repères ; `image-view.ts` : zoom ; `tech.ts` : description des tirs et anciens formats
  - `options.ts`, `key-options.ts`, `backup-options.ts`, `filters.ts` : fenêtres de réglages ; `sharing.ts`, `updates.ts`, `captures.ts`, `popup.ts`
  - `theme.ts` : couleurs choisies, pour le menu et les vignettes ; dans `style.css`, toujours passer par les variables
  - `callouts.ts` : noms de zones de la communauté et leur position, par map ; à défaut, ceux de l'API
- Vignettes par-dessus le jeu : `panel.*` (lineup : position et résultat, puis visée ; `mark.ts` dessine les repères, partagé avec l'interface), `map.html` et `map-panel.ts` (copie de `#map`, affichée quand Alt est relâché seul : `watchAlt()` lit Alt et Tab avec `GetAsyncKeyState`, sans hook clavier ; les filtres restent dans l'interface), `queue.*` (screens en attente en mode création, exclue des captures d'écran)
- `capture.html`, `capture.ts` : fenêtre cachée qui garde le flux d'écran ouvert pour des captures instantanées
- Raccourcis, langue, couleurs, filtres et dossier de sauvegarde sont dans `settings.json`
- `build/icon.svg` : dessin du logo ; `build/icon.ico` (application) et `src/ui/logo.png` (fenêtre, README) en sont tirés, avec des traits plus épais jusqu'à 48 px. Le logo de l'en-tête, dans `index.html`, suit le thème
- `README.md` (anglais) et `README.fr.md` : même contenu, à modifier ensemble ; leurs images sont dans `docs/`
- `test/*.test.mjs` : interface avec une fausse `window.api`, export et import, raccourcis, sauvegarde, traductions. Ils portent sur `out-test/`, où `test/pages/` rend l'état de la page accessible ; `test/smoke.mjs` : démarrage de la vraie application

## Commandes
`npm start` pour lancer, `npm run watch` pour refabriquer à chaque changement. Avant chaque commit : `npm test`, `npm run lint`, `npm run typecheck` et `npm run format`. Commits en anglais, au format Conventional Commits (`feat:`, `fix:`…). Version : `npm version patch`, puis pousser `main` et le seul tag `vX.Y.Z` (GitHub Actions publie).

## Règles
- Ne jamais lire la mémoire de Valorant, y injecter du code ou simuler des entrées (Vanguard). Seules les API de fenêtres Windows sont utilisées.
- Ne pas casser les lineups existantes (`%APPDATA%\lineup-overlay\lineups.json`) : tout nouveau champ est facultatif, toute conversion garde l'ancien format lisible. Ne pas changer `userData`.
- En jeu, chaque clic compte : ne pas ajouter d'étape pour retrouver une lineup.
- Boutons : hauteur `--h` et arrondi `--r` partout.
- Pas de contenu repris de Strats.gg.

## Repères
- Lineup : `{ id, map, agent, side: 'attaque'|'défense', ab, start, via, end, images: [{url, dots}], pos, result, video, desc, shots, techs, goal, fav }`. Coordonnées sur 1024, avant rotation de la map.
- Les intentions d'origine, par agent et par sort, sont dans `GOALS` (`src/ui/goals.ts`) ; celles de l'utilisateur dans `settings.json` (`goals`, sous la clé `sort|côté` ; une ancienne clé `sort` seule vaut pour les deux côtés), avec `name` (valeur enregistrée dans les lineups, ne change jamais) et `label` (texte affiché). Leurs touches vont par position : `goal:1` à `goal:9`.
- La map tourne pour mettre le spawn de son côté en bas (`rot` dans `base()`).
