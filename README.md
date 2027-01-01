<div align="center">

<img src="src/ui/logo.png" width="96" alt="Lineup Overlay logo">

# Lineup Overlay

**Find the right Valorant lineup in seconds, without leaving the game.**

[![Build](https://github.com/LeckDev/ValorantLineup/actions/workflows/build.yml/badge.svg)](https://github.com/LeckDev/ValorantLineup/actions/workflows/build.yml)
[![Latest release](https://img.shields.io/github/v/release/LeckDev/ValorantLineup)](https://github.com/LeckDev/ValorantLineup/releases/latest)
![Platform: Windows](https://img.shields.io/badge/platform-Windows-0078d4)
[![License: MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

[Download](https://github.com/LeckDev/ValorantLineup/releases/latest) · [Features](#features) · [Usage](#usage) · [Architecture](#architecture) · [Français](README.fr.md)

<img src="docs/demo.webp" width="860" alt="Demo: filter the map in game, pick a lineup, see where to stand and what to line up, then land the throw">

</div>

## Why

A *lineup* is a precise spot and aim point that lets you land an ability on a target you cannot see. Players collect dozens of them as videos and screenshots, but a round leaves only a few seconds to find the right one.

Lineup Overlay keeps your own lineups on an interactive map, filters them by situation with single keys, and displays the chosen one on top of the game.

## Features

- **Interactive map**: browse by target or by starting position, with trajectories, bounces and community callouts.
- **Situational filters**: customizable for each agent, ability and side (attack or defense).
- **In-game panels**: filter the map and read a lineup while you keep playing.
- **Automatic zoom on aim points**: markers stay readable in a small panel, and multi-shot lineups show every aim point at once.
- **Fast capture**: take position, aim and result screenshots with hotkeys, then place the lineup on the map in a few clicks.
- **Backup and sharing**: automatic backups, restore, and single-file export and import with images and videos.
- **Personalization**: configurable shortcuts, color themes, English and French.
- **Updates on your terms**: new versions are announced in the app and installed only when you ask.

<div align="center">
<img src="docs/map.png" width="680" alt="Interactive map of Haven showing Sova lineups, with two trajectories leading to the same target">
<br><sub>Two ways to reach the same target, with their bounces.</sub>
<br><br>
<img src="docs/panel.png" width="680" alt="In-game panel: position and result on the first page, zoomed aim point on the second">
<br><sub>The in-game panel: where to stand and what to expect, then where to aim.</sub>
</div>

## Installation

1. Download `LineupOverlay-Setup.exe` from the [latest release](https://github.com/LeckDev/ValorantLineup/releases/latest).
2. Run it. The installer is not code-signed yet, so Windows SmartScreen may appear: choose **More info**, then **Run anyway**.
3. Set Valorant to **Windowed Fullscreen**.

The app ships without lineups: you build your own collection or import one shared by a friend.

## Usage

| Default key | Action |
|---|---|
| `Alt` (released alone) | Show the map panel in game, or close the open panel |
| `Alt` + `D` | Open the full map to pick a lineup, or hide it |
| `Alt` + `S` | Show or hide the last selected lineup |
| `F` | In a lineup panel: switch between position and aim |
| `A` / `E` / `F` | On the map: targets or positions / attack or defense / favorites |
| `1` to `9` | On the map: toggle the agent's filters |

**Creating a lineup.** Turn on creation mode (✎), then capture the position (`F7`), the aim (`F8`) and the result (`F9`) in game. `F10` starts the next lineup and `F6` removes the last capture. On the map, click the starting point, `Shift` + click each bounce, then click the target.

While a panel is open, the keys it uses are not sent to the game. Every shortcut can be changed in the options.

## Architecture

The app is built with **Electron** and strict **TypeScript**, with no UI framework. [esbuild](https://esbuild.github.io) bundles it in under a second, and native window control goes through the Win32 API with [koffi](https://koffi.dev).

```
src/main      windows, hotkeys, captures, files, updates
src/preload   the only functions each page can call
src/shared    types, shortcuts and translations used on both sides
src/ui        pages: one module per responsibility
```

```mermaid
flowchart LR
  subgraph main["Main process"]
    M["main.ts<br>windows, hotkeys, captures, updates"]
    S["share.ts<br>export and import"]
    B["backup.ts<br>backup and restore"]
  end
  P["preload.ts<br>context bridge"]
  subgraph views["Windows"]
    UI["index.html<br>map and editor"]
    MP["map.html<br>in-game map"]
    LP["panel.html<br>in-game lineup"]
    Q["queue.html<br>pending captures"]
  end
  M --- S
  M --- B
  M <--> P
  P <--> UI
  P <--> MP
  P <--> LP
  P <--> Q
  M <--> W["Win32 API"]
```

Some of the problems it solves:

- **Overlay without stealing focus**: panels are raised with `SetWindowPos` and never activated, so the game stays in the foreground.
- **Large exports**: media files are streamed into a custom container instead of one huge JSON string, and written to a temporary file first so an interrupted export never damages an existing one.
- **Backward compatibility**: new data fields are optional, so older lineups remain readable.
- **Instant captures**: a hidden window keeps the screen stream open, which avoids a delay on each screenshot.
- **Isolated pages**: no window has access to Node.js. Each one can only call the functions its preload script exposes.

### Quality

Automated tests cover the interface in a real browser (Playwright), shortcuts, export and import, backups and translations. On every push, GitHub Actions checks formatting, lint rules and types, runs the tests, builds the installer, installs it silently and checks that the app starts. Version tags are then published as releases.

## Development

Requires Windows, [Git](https://git-scm.com) and [Node.js](https://nodejs.org) 22 or later.

```sh
git clone https://github.com/LeckDev/ValorantLineup.git
cd ValorantLineup
npm install
npm start
```

| Command | Purpose |
|---|---|
| `npm start` | Build and run the app (close the installed version first) |
| `npm run watch` | Rebuild on every change, then press `Ctrl` + `R` in the app |
| `npm run lint` / `npm run typecheck` | Check the code with ESLint and TypeScript |
| `npm run format` | Format the code with Prettier |
| `npm test` | Run the test suite |
| `npm run smoke` | Start the real app and check that it loads |
| `npm run dist` | Build the installer in `dist/` |

`npm start` uses the same data as the installed app. Export your lineups before making significant changes.

## Privacy and game integrity

- Lineups, images and settings stay on your computer, in `%APPDATA%\lineup-overlay`. There is no account and no telemetry. The app goes online only to load map and agent data, load its font from Google Fonts, and check for or download updates.
- The app does not read the game's memory, inject code or simulate input. It relies on standard Windows APIs for windows, hotkeys and screen capture.
- It has not been reviewed or approved by Riot Games. Use it at your own discretion.

## License

The source code is released under the [MIT License](LICENSE). It does not cover Valorant names, images and other assets.

## Credits

Map and agent data: [valorant-api.com](https://valorant-api.com).

Lineup Overlay is an unofficial fan project. It is not affiliated with or endorsed by Riot Games. Valorant and its assets are the property of Riot Games, Inc.
