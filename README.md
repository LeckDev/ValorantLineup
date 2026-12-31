<img src="src/logo.png" width="96" alt="">

# Lineup Overlay

Overlay Windows pour créer, trier et retrouver ses lineups Valorant en jeu.

**[Télécharger la dernière version](https://github.com/LeckDev/ValorantLineup/releases/latest)** (`LineupOverlay-Setup.exe`)

L'installateur n'est pas signé : si SmartScreen s'affiche, clique sur « Informations complémentaires » puis « Exécuter quand même ». Ensuite, une popup s’affiche quand une nouvelle version existe : elle se télécharge et s’installe seulement si tu cliques sur « Mettre à jour ».

## Utilisation

Valorant doit être en **plein écran fenêtré**.

| Touche | Action |
|---|---|
| Alt + D | Ouvrir la map ou la ramener devant ; la masquer si elle est déjà active |
| Alt + S | Afficher / masquer la vignette de la dernière lineup choisie (la map si aucune n'est choisie), sans quitter le jeu |
| Alt seul, au relâchement | Afficher la map dans une vignette, à filtrer sans quitter le jeu ; si une vignette est affichée (map ou lineup), la fermer |
| A / E / F et 1 à 9 | Filtres de cette vignette, comme sur la map ; tant qu'elle est affichée, le jeu ne reçoit plus ces touches |
| F | Vignette d'une lineup : passer de la position et du résultat à la visée, et inversement ; tant qu'elle est affichée, le jeu ne reçoit plus cette touche |
| F7 | Capturer la position (mode création) |
| F8 | Capturer la visée (mode création) |
| F9 | Capturer le résultat final (mode création) |
| F10 | Passer à la lineup suivante (mode création) |
| F6 | Supprimer le dernier screen (mode création) |
| A / E / F | Sur la map : arrivées ou départs / attaque ou défense / favoris |
| 1 à 9 | Sur la map : filtres de l'agent, dans l'ordre affiché |

Tous ces raccourcis se changent dans les options (**⚙**), comme les couleurs du menu. Le bouton **FR / EN**, à côté, change la langue.

Chaque agent a ses propres filtres, différents en attaque et en défense : l'icône de réglages, à côté d'« Arrivées / Départs », permet d'en créer, d'en renommer et d'en supprimer.

En jeu, un clic sur une lineup l'affiche dans une vignette à droite et rend la souris au jeu. En mode création ou hors du jeu, elle s'ouvre en grand.

Pour filtrer sans alt-tab : Alt relâché seul affiche la map, 4 garde par exemple les lineups d'info, puis Alt + D ouvre la map avec les mêmes filtres pour choisir une lineup. Pour garder ces touches en jeu, les options permettent d'ajouter Alt ou Ctrl aux filtres. Cette vignette est désactivée en mode création.

En mode création, les screens déjà pris s'affichent en bas à gauche du jeu. Cette vignette n'apparaît pas sur les captures d'écran, ni dans les enregistrements vidéo.

En mode création (✎) : clic pour le départ, Maj + clic pour chaque rebond, clic pour l'arrivée.

L'application est livrée sans lineups. Les tiennes restent sur ton PC, dans `%APPDATA%\lineup-overlay` ; « Exporter », dans les options, en fait un fichier à partager.

La liste des lineups est sauvegardée automatiquement dans ce dossier (10 dernières versions). Pour sauvegarder aussi les images, choisis un dossier dans les options, si possible sur un autre disque : « Restaurer » y reprend la liste et les images, même sur un nouveau PC.

## Développement

Il faut [Node.js](https://nodejs.org) 22 ou plus récent et [Git](https://git-scm.com).

```
git clone https://github.com/LeckDev/ValorantLineup.git
cd ValorantLineup
npm install
npm start
```

Quitte d'abord l'application installée : une seule instance peut tourner. `npm start` utilise tes vraies lineups, donc fais un export avant de gros changements. Après une modification de l'interface, **Ctrl + R** suffit ; pour `main.js` ou `preload.js`, relance `npm start`.

- `npm test` : teste l'interface
- `npm run dist` : fabrique l'installateur dans `dist/`

## Publier une version

```
npm version patch
git push --follow-tags
```

Sans terminal : change `version` dans `package.json`, puis crée une Release sur GitHub avec le tag correspondant (`v1.2.0` pour `1.2.0`).

GitHub teste, fabrique l'installateur et le publie dans les Releases. Les applications déjà installées le proposent ensuite.

---

Projet non officiel, sans lien avec Riot Games et non approuvé par Riot Games. Images des maps et agents : [valorant-api.com](https://valorant-api.com).
