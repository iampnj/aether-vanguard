# Aether Vanguard

<div align="center">

**An arcade-roguelite deep space combat game built with zero-dependency HTML5 Canvas 2D, modern ES Modules, and procedural Web Audio synthesis.**

[![Play Live](https://img.shields.io/badge/Play%20Live-aether--vanguard.vercel.app-0ea5e9?style=for-the-badge&logo=vercel&logoColor=white)](https://aether-vanguard.vercel.app)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-0%20Runtime-34d399?style=for-the-badge)](#architecture--engineering-highlights)
[![License: MIT](https://img.shields.io/badge/License-MIT-fbbf24?style=for-the-badge)](./LICENSE)

</div>

---

## Visual Showcase

| Hangar & Starfighter Select | Live Combat & HUD |
| :---: | :---: |
| ![Hangar and Starfighter Selection](./docs/screenshots/hangar-title.png) | ![Active Combat Gameplay](./docs/screenshots/combat-gameplay.png) |

| Sector Dreadnought Boss Fight | Starforge Upgrade Draft |
| :---: | :---: |
| ![Dreadnought Boss Encounter](./docs/screenshots/boss-encounter.png) | ![Starforge Upgrade Draft Modal](./docs/screenshots/upgrade-draft.png) |

---

## Gameplay Highlights

- **Three Distinct Starfighter Classes:**
  - **Vanguard Mk.IV** (`BALANCED`): Precision twin pulse cannons with balanced hull, energy shields, and thrusters.
  - **Spectre-9** (`INTERCEPTOR`): High-speed stealth frame with tri-scatter bolts and rapid **Nova Dash** cooldown.
  - **Titan Aegis** (`GUNSHIP`): Heavy armored cruiser firing piercing plasma lances with reinforced plating.
- **Roguelite Starforge Progression:** Clear each sector wave to draft 1 of 3 randomized upgrades — stack **Split-Barrel Arrays**, **Homing Micro-Pods**, **Orbital Sentinel Drones**, **Hyper-Velocity Piercing Bolts**, **Aegis Capacitors**, and **Singularity EMP Cores**.
- **Escalating Enemy Roster & Bosses:** Battle Scout Darts, Orbiting Gunships, telegraphed Kamikaze Chargers, Armored Corvettes, fracturing Asteroids, and multi-phase **Dreadnought Bosses** (*Chronos Dreadnought*, *Crimson Valkyrie*, *Obsidian Singularity*) every 5th wave.
- **Tactical Defensive Systems:** Trigger **Nova Dash** (`Shift` / Right-Click) for brief invulnerability and a bullet-clearing kinetic burst, or unleash **EMP Overdrive** (`E` / `Q`) at 100% charge to wipe enemy barrages across the arena.
- **Procedural Web Audio Synthesizer:** Zero external MP3/WAV assets — laser fire, missile launches, impacts, filtered-noise explosions, shield chimes, and boss klaxons are synthesized in real time via the Web Audio API.

---

## Controls

| Action | Keyboard / Mouse | Touch / Mobile |
| :--- | :--- | :--- |
| **Move Starfighter** | `W A S D` or `Arrow Keys` (or optional Pointer Follow) | Virtual Left Thumbstick |
| **Fire Primary Weapons** | `Space` or `Left Click` (Auto-Fire toggleable) | Auto-Fire enabled |
| **Nova Dash** | `Shift` or `Right Click` | `DASH` button |
| **EMP Overdrive** | `E` or `Q` (at 100% charge) | `EMP` button |
| **Draft Upgrade** | `1`, `2`, `3` or Click | Tap upgrade card |
| **Pause Mission** | `P` or `Escape` | HUD `Pause` button |

---

## Architecture & Engineering Highlights

- **Decoupled Simulation & Rendering Loop:** `SpaceGame` ([`src/game.js`](./src/game.js)) runs clamped-`dt` physics, collision math, wave spawning, and boss state machines independently from `GameRenderer` ([`src/renderer.js`](./src/renderer.js)), enabling deterministic headless unit testing in Node.js without a browser DOM.
- **DPR-Aware Responsive Canvas:** Automatically scales via `ResizeObserver` and capped `devicePixelRatio`, paired with `100dvw` / `100dvh` viewport units and a 3-layer parallax starfield + warp-streak transitions.
- **Modern Web Standards & Accessibility:**
  - Native `<dialog>` top-layer modals (`showModal()`) with `overscroll-behavior: contain` backdrop scroll containment and progressive `closedby="any"` fallback.
  - System `prefers-reduced-motion` detection plus an in-game **Low Flash / Reduced Motion** toggle, automatic tab-blur pausing (`visibilitychange`), `:focus-visible` keyboard rings, and a debounced `aria-live="polite"` status announcer.
  - Immutable leaderboard sorting via `Array.prototype.toSorted()` and deep cloning via `structuredClone()` in [`src/storage.js`](./src/storage.js).
- **Automated Quality Checks:** Includes a Node `node:test` simulation suite ([`tests/game.test.mjs`](./tests/game.test.mjs)) and GitHub Actions CI ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml)) + GitHub Pages CD ([`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml)).

---

## Project Structure

```text
aether-vanguard/
├── .github/workflows/
│   ├── ci.yml                # Syntax checks & Node simulation test suite
│   └── deploy-pages.yml      # Automated GitHub Pages deployment
├── docs/screenshots/         # Gameplay & UI screenshots
├── src/
│   ├── audio.js              # Procedural Web Audio API sound synthesizer
│   ├── constants.js          # Ship classes, upgrade catalog, boss roster
│   ├── game.js               # Headless-testable 60fps simulation engine
│   ├── main.js               # Input controller, HUD bindings, dialog lifecycle
│   ├── renderer.js           # DPR-aware Canvas 2D vector & particle renderer
│   └── storage.js            # LocalStorage settings & top-5 leaderboard
├── tests/
│   └── game.test.mjs         # Automated simulation tests (node --test)
├── favicon.svg
├── index.html
├── LICENSE
├── package.json
├── styles.css
└── vercel.json
```

---

## Local Development & Testing

```bash
# Run syntax checks and automated simulation tests
npm test

# Serve locally on any static file server
npm run dev
```

## Deployment

- **Vercel:** Live at [https://aether-vanguard.vercel.app](https://aether-vanguard.vercel.app) with security & cache headers configured in [`vercel.json`](./vercel.json).
- **GitHub Pages:** Automatically deploys from `main` via [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml).

---

## License

Released under the [MIT License](./LICENSE).
