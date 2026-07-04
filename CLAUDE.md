# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Neon Runner is an endless-runner browser game built with Phaser 3.54.0 (vanilla JavaScript, no build system). It was a CMPM120 (UCSC) student project, released May 2021, and is deployed via GitHub Pages (`_config.yml` sets the Jekyll theme; `index.html` at the repo root is the entry point).

## Running the Game

There is no build step, package manager, linter, or test suite. Serve the repo root over HTTP and open it in a browser:

```
python3 -m http.server
```

Then visit `http://localhost:8000`. Opening `index.html` directly via `file://` will fail because asset loading requires HTTP.

## Architecture

All code loads through plain `<script>` tags in `index.html` — there are no modules or imports. **Load order matters**: `lib/phaser.js`, `lib/dat.gui.js`, then the scene classes (`Credit.js`, `Menu.js`, `Jump.js`), then `src/main.js` last, since `main.js` references the scene classes when constructing the Phaser game config. Any new scene file must be added to `index.html` before `main.js`.

- `src/main.js` — Creates the Phaser game (WebGL, 840×525, arcade physics) with scene list `[Menu, Credit, Jump]`. Also declares shared **global variables** used across scene files: `cursors`, the `key*` keyboard variables (`keyM`, `keyR`, `keyP`, etc.), `SCALE`, `tileSize`, `borderUISize`, `borderPadding`, and the `game` object itself. Scenes assign to and read these globals directly.
- `src/scenes/Menu.js` — `menuScene`. (P) starts the game, (C) shows credits.
- `src/scenes/Credit.js` — `creditScene`. (M) returns to menu.
- `src/scenes/Jump.js` — `jumpScene`, the actual gameplay and the bulk of the logic: player movement/multi-jump, enemy "drivers" and a coin that wrap around the world, collision handlers, animations from a texture atlas, a 1-second timer (`updateTime`) that drives the survival clock and game-over handling, and background-music pause/resume across scene switches. Tunable gameplay constants (`ACCELERATION`, `JUMP_VELOCITY`, `MAX_JUMPS`, `Y_GRAVITY`, etc.) are set at the top of `create()`; a dat.gui panel for tweaking them exists but is disabled via the `guiGenerated` flag.
- `lib/` — vendored Phaser 3.54.0 and dat.gui; do not edit these.
- `assets/` — images, audio, and the texture atlas (`spritesheet.png` + `spritesheet.json`). Character animation frames (`walk01`–`walk06`, `stand01`–`stand02`, `dead01`–`dead02`, `jump`, `enemy`, `money`) are atlas frame names, so renaming assets requires updating `spritesheet.json`.

## Conventions and Gotchas

- Scenes are referenced by their string keys (`'menuScene'`, `'creditScene'`, `'jumpScene'`) passed to `super()` in each constructor.
- Best survival time persists in `localStorage` under `"NeonRunnerBestTime"` — note `main.js` resets it to 0 on every page load.
- Keyboard input is polled in `update()` with `Phaser.Input.Keyboard.JustDown()` on the shared global key variables; keys must be registered with `addKey()` in each scene's `create()` before use.
- The codebase deliberately keeps `"use strict"` (declared once in `main.js`) and relies on cross-file globals rather than any encapsulation — follow that existing style rather than introducing modules.
- There is substantial commented-out legacy code (ground tiles, AABB checks, old configs) left in place from the class project; treat it as historical reference.
