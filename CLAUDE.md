# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Neon Runner is an endless-runner browser game built with Phaser 3.54.0 (vanilla JavaScript, no bundler). It began as a CMPM120 (UCSC) student project and is deployed two ways: as a GitHub Pages site (`index.html` at the repo root is the entry point) and as a native iOS app via a Capacitor wrapper (`ios/`), distributed through TestFlight.

## Commands

- `python3 -m http.server` (or `npm start`) — serve the game locally at the repo root; `file://` won't work because asset loading requires HTTP.
- `npm run build` — copy `index.html`, `src/`, `lib/`, `assets/` into `www/` (the Capacitor webDir). `www/` is gitignored build output.
- `npm run ios:sync` — build `www/` and sync it into the iOS project (`pod install` only runs on macOS; on Linux it's skipped with a warning, which is fine).
- There is no linter or test suite. Verification is manual/Playwright: serve the game, drive it in Chromium, and watch for page errors (note: headless Chromium can't decode the `.m4a` BGM — the game guards for this and plays silently).

## Deployment

- **iOS/TestFlight**: `.github/workflows/ios-testflight.yml` (manual dispatch or `v*` tag) builds on a macOS runner, signs with certificates from repo secrets, and uploads to TestFlight. Setup and required secrets are documented in `docs/TESTFLIGHT.md`. The bundle ID is `com.lelandjin.neonrunner`; the provisioning profile must be named exactly "Neon Runner App Store".
- **Web**: GitHub Pages serves the repo root directly — there is no build step for web, so the game at the root must always be runnable as-is.

## Architecture

All game code loads through plain `<script>` tags in `index.html` — no modules or imports. **Load order matters**: `lib/phaser.js`, then the scene classes (`Credit.js`, `Menu.js`, `Jump.js`), then `src/main.js` last, since `main.js` references the scene classes when constructing the Phaser game config. Any new scene file must be added to `index.html` before `main.js`.

- `src/main.js` — Creates the Phaser game (WebGL, fixed 840×525 world, `Phaser.Scale.FIT` so it letterboxes onto any screen, arcade physics) with scene list `[Menu, Credit, Jump]`. Declares shared **global variables** used across scene files: `cursors`, the `key*` keyboard variables, `SCALE`, `tileSize`, `borderUISize`, `borderPadding`, `IS_TOUCH` (touch-device detection that gates all mobile UI), and the `game` object itself. Scenes assign to and read these globals directly.
- `src/scenes/Menu.js` — `menuScene`. Tappable PLAY/CREDITS buttons plus keyboard (P/C). A solid panel deliberately covers legacy key-hint text that is baked into the `MENU.png` background image.
- `src/scenes/Credit.js` — `creditScene`. Tap anywhere or (M) to return.
- `src/scenes/Jump.js` — `jumpScene`, the bulk of the logic. Core systems, each in its own method: a timer-driven enemy spawner whose delay tightens with elapsed time (`spawnEnemy`/`scheduleNextEnemy`; ~25% are red-tinted "chasers" that steer toward the player's height in `update`), a respawning coin (`spawnCoin`) feeding a score/multiplier system (every 5 coins raises the multiplier, max x5; score also trickles per second in `updateTime`), an occasional shield power-up that absorbs one hit with a 1s invulnerability window (`scheduleShield`/`hitEnemy`, tracked by `hasShield`/`invulnUntil`), difficulty ramps every 15 s via `gameSpeed` (max 3x — scales spawn rate, enemy velocity, and background scroll), plus juice (coin particle bursts, `addFloatingText`, camera shake/flash). HUD top bar, game-over overlay (`onGameOver`), touch controls (`createTouchControls`, only when `IS_TOUCH`), and BGM reuse across restarts via `this.sound.get('bgm')`. Player-feel constants (`ACCELERATION`, `JUMP_VELOCITY`, `MAX_JUMPS`, `Y_GRAVITY`) are set at the top of `create()`.
- `lib/` — vendored Phaser 3.54.0 (and dat.gui, no longer loaded); do not edit these. Note the Phaser version: use the 3.5x particle API (`add.particles(key).createEmitter(...)`), not the 3.60+ API.
- `assets/` — images, audio, and the texture atlas (`spritesheet.png` + `spritesheet.json`). Atlas frame names: `walk01`–`walk06`, `stand01`–`stand02`, `dead01`–`dead02`, `jump`, `enemy`, `money`, `ground`, `bouns`. Renaming assets requires updating `spritesheet.json`.
- `ios/` — generated Capacitor Xcode project, committed so CI can build it. `ios/App/App/Info.plist` is hand-edited: landscape-only, status bar hidden. Regenerating the platform (`npx cap add ios`) would lose those edits. Web assets inside `ios/App/App/public/` are synced build output — never edit them directly.

## Input Handling Pattern

Keyboard and touch feed the same state each frame in `Jump.update()`: movement is `cursors.left.isDown || this.touchLeft` (the on-screen buttons set `touchLeft`/`touchRight`/`touchJump` flags on pointer events), and the variable-height multi-jump tracks hold time in `this.jumpHoldMs` (jump velocity applies while held < 150 ms; releasing consumes one of `this.jumps`). Any new input should extend these unified checks rather than adding parallel key-specific branches.

## Conventions and Gotchas

- Scenes are referenced by their string keys (`'menuScene'`, `'creditScene'`, `'jumpScene'`) passed to `super()` in each constructor.
- Best score persists in `localStorage` under `"NeonRunnerBestScore"`; `main.js` initializes it only when absent — don't reintroduce the old unconditional reset.
- Audio can legitimately be missing at runtime (headless Chromium can't decode `.m4a`), so guard `this.cache.audio.exists(...)` before `sound.add`, as the BGM code does.
- Sprites get destroyed mid-game (drivers on crash, coins on pickup) — guard `active`/`body` before calling `physics.world.wrap` or similar on them.
- The codebase deliberately keeps `"use strict"` (declared once in `main.js`) and relies on cross-file globals rather than modules — follow that existing style.
