<div align="center">

<img src="src/ui/logo.png" width="96" alt="Logo de Lineup Overlay">

# Lineup Overlay

**Retrouver la bonne lineup Valorant en quelques secondes, sans quitter le jeu.**

[![Build](https://github.com/LeckDev/ValorantLineup/actions/workflows/build.yml/badge.svg)](https://github.com/LeckDev/ValorantLineup/actions/workflows/build.yml)
[![Latest release](https://img.shields.io/github/v/release/LeckDev/ValorantLineup)](https://github.com/LeckDev/ValorantLineup/releases/latest)
![Platform: Windows](https://img.shields.io/badge/platform-Windows-0078d4)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

[Télécharger](https://github.com/LeckDev/ValorantLineup/releases/latest) · [Fonctionnalités](#fonctionnalités) · [Utilisation](#utilisation) · [Architecture](#architecture) · [English](README.md)

<img src="docs/demo.webp" width="860" alt="Démonstration : filtrer la map en jeu, choisir une lineup, voir où se placer et quel repère viser, puis réussir le lancer">

</div>

## Pourquoi

Une *lineup* est une position et un point de visée précis, qui permettent d'envoyer une compétence sur une cible invisible. Les joueurs en accumulent des dizaines en vidéos et en captures d'écran, mais une manche ne laisse que quelques secondes pour retrouver la bonne.

Lineup Overlay range tes propres lineups sur une map interactive, les filtre selon la situation avec une seule touche et affiche celle que tu choisis par-dessus le jeu.

## Fonctionnalités

- **Map interactive** : recherche par arrivée ou par départ, avec trajectoires, rebonds et noms de zones de la communauté.
- **Filtres par situation** : personnalisables pour chaque agent, compétence et côté (attaque ou défense).
- **Vignettes en jeu** : filtrer la map et lire une lineup sans arrêter de jouer.
- **Zoom automatique sur la visée** : les repères restent lisibles dans une petite vignette, et les lineups à plusieurs tirs montrent toutes les visées en même temps.
- **Capture rapide** : position, visée et résultat se capturent au clavier, puis la lineup se place sur la map en quelques clics.
- **Sauvegarde et partage** : sauvegardes automatiques, restauration, export et import en un seul fichier, images et vidéos comprises.
- **Personnalisation** : raccourcis modifiables, thèmes de couleurs, français et anglais.
- **Mises à jour à la demande** : l'application les annonce et ne les installe que si tu l'acceptes.

<div align="center">
<img src="docs/map.png" width="680" alt="Map interactive de Haven avec des lineups de Sova et deux trajectoires vers la même arrivée">
<br><sub>Deux façons d'atteindre la même arrivée, avec leurs rebonds.</sub>
<br><br>
<img src="docs/panel.png" width="680" alt="Vignette en jeu : position et résultat sur la première page, visée agrandie sur la seconde">
<br><sub>La vignette en jeu : où se placer et le résultat attendu, puis où viser (captures en anglais).</sub>
</div>

## Installation

1. Télécharge `LineupOverlay-Setup.exe` depuis la [dernière version](https://github.com/LeckDev/ValorantLineup/releases/latest).
2. Lance-le. L'installateur n'est pas encore signé : si Windows SmartScreen s'affiche, choisis **Informations complémentaires**, puis **Exécuter quand même**.
3. Règle Valorant en **plein écran fenêtré**.

L'application est livrée sans lineups : tu crées ta collection ou tu importes celle d'un ami.

## Utilisation

| Touche par défaut | Action |
|---|---|
| `Alt` (relâché seul) | Afficher la vignette de la map en jeu, ou fermer la vignette ouverte |
| `Alt` + `D` | Ouvrir la map complète pour choisir une lineup, ou la masquer |
| `Alt` + `S` | Afficher ou masquer la dernière lineup choisie |
| `F` | Dans la vignette d'une lineup : passer de la position à la visée |
| `A` / `E` / `F` | Sur la map : arrivées ou départs / attaque ou défense / favoris |
| `1` à `9` | Sur la map : activer les filtres de l'agent |

**Créer une lineup.** Active le mode création (✎), puis capture en jeu la position (`F7`), la visée (`F8`) et le résultat (`F9`). `F10` passe à la lineup suivante et `F6` supprime la dernière capture. Sur la map, clique sur le départ, fais `Maj` + clic pour chaque rebond, puis clique sur l'arrivée.

Tant qu'une vignette est ouverte, le jeu ne reçoit pas les touches qu'elle utilise. Tous les raccourcis se changent dans les options.

## Architecture

L'application utilise **Electron** et **TypeScript** en mode strict, sans framework d'interface. [esbuild](https://esbuild.github.io) l'assemble en moins d'une seconde, et le contrôle des fenêtres passe par l'API Win32 avec [koffi](https://koffi.dev).

```
src/main      fenêtres, raccourcis, captures, fichiers, mises à jour
src/preload   les seules fonctions que chaque page peut appeler
src/shared    types, raccourcis et traductions utilisés des deux côtés
src/ui        les pages : un module par responsabilité
```

```mermaid
flowchart LR
  subgraph main["Processus principal"]
    M["main.ts<br>fenêtres, raccourcis, captures, mises à jour"]
    S["share.ts<br>export et import"]
    B["backup.ts<br>sauvegarde et restauration"]
  end
  P["preload.ts<br>pont sécurisé"]
  subgraph views["Fenêtres"]
    UI["index.html<br>map et éditeur"]
    MP["map.html<br>map en jeu"]
    LP["panel.html<br>lineup en jeu"]
    Q["queue.html<br>captures en attente"]
  end
  M --- S
  M --- B
  M <--> P
  P <--> UI
  P <--> MP
  P <--> LP
  P <--> Q
  M <--> W["API Win32"]
```

Quelques problèmes résolus :

- **Un overlay qui ne prend pas le focus** : les vignettes passent devant avec `SetWindowPos` sans jamais être activées, donc le jeu reste au premier plan.
- **Des exports volumineux** : les médias sont écrits en flux dans un format dédié plutôt que dans un énorme JSON, et d'abord dans un fichier temporaire. Un export interrompu n'abîme donc jamais le précédent.
- **La compatibilité** : les nouveaux champs sont facultatifs, donc les anciennes lineups restent lisibles.
- **Des captures instantanées** : une fenêtre cachée garde le flux d'écran ouvert, ce qui évite un délai à chaque capture.
- **Des pages isolées** : aucune fenêtre n'a accès à Node.js. Chacune ne peut appeler que les fonctions exposées par son script de préchargement.

### Qualité

Des tests automatisés couvrent l'interface dans un vrai navigateur (Playwright), les raccourcis, l'export et l'import, les sauvegardes et les traductions. À chaque push, GitHub Actions vérifie la mise en forme, les règles de code et les types, lance les tests, fabrique l'installateur, l'installe en silence et vérifie que l'application démarre. Les tags de version sont ensuite publiés dans les Releases.

## Développement

Il faut Windows, [Git](https://git-scm.com) et [Node.js](https://nodejs.org) 22 ou plus récent.

```sh
git clone https://github.com/LeckDev/ValorantLineup.git
cd ValorantLineup
npm install
npm start
```

| Commande | Rôle |
|---|---|
| `npm start` | Fabriquer et lancer l'application (fermer d'abord la version installée) |
| `npm run watch` | Refabriquer à chaque changement, puis `Ctrl` + `R` dans l'application |
| `npm run lint` / `npm run typecheck` | Vérifier le code avec ESLint et TypeScript |
| `npm run format` | Mettre en forme le code avec Prettier |
| `npm test` | Lancer les tests |
| `npm run smoke` | Démarrer la vraie application et vérifier qu'elle se charge |
| `npm run dist` | Fabriquer l'installateur dans `dist/` |

`npm start` utilise les mêmes données que l'application installée. Exporte tes lineups avant de gros changements.

## Confidentialité et respect du jeu

- Les lineups, les images et les réglages restent sur ton PC, dans `%APPDATA%\lineup-overlay`. Il n'y a ni compte ni télémétrie. L'application va en ligne seulement pour charger les données des maps et des agents, charger sa police depuis Google Fonts, et chercher ou télécharger les mises à jour.
- L'application ne lit pas la mémoire du jeu, n'y injecte pas de code et ne simule aucune entrée. Elle utilise les API standard de Windows pour les fenêtres, les raccourcis et la capture d'écran.
- Elle n'a été ni examinée ni approuvée par Riot Games. Son utilisation est sous ta responsabilité.

## Licence

Le code source est publié sous [licence MIT](LICENSE). Elle ne couvre ni le nom, ni les images, ni les autres contenus de Valorant.

## Crédits

Données des maps et des agents : [valorant-api.com](https://valorant-api.com).

Lineup Overlay est un projet de fan non officiel, sans lien avec Riot Games et non approuvé par Riot Games. Valorant et ses contenus appartiennent à Riot Games, Inc.
