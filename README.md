# Aether Vanguard

An arcade-roguelite deep space combat game built with zero-dependency HTML5 Canvas 2D, modern CSS, ES Modules, and procedural Web Audio synthesis.

## Features

- **3 Playable Starfighter Classes:**
  - **Vanguard Mk.IV** — Balanced twin pulse interceptor
  - **Spectre-9** — Agile tri-scatter striker with rapid Nova Dash
  - **Titan Aegis** — Heavy plasma-lance gunship with reinforced shields
- **Roguelite Starforge Upgrades:** Draft 1 of 3 tactical upgrades after every sector wave (homing micro-missiles, orbital sentinel drones, split-barrel arrays, piercing bolts, shield capacitors, EMP cores, and more).
- **Enemy Roster & Sector Bosses:** Battle scout darts, orbiting gunships, telegraphed kamikaze chargers, armored corvettes, breakable asteroids, and multi-phase Dreadnought bosses every 5th wave.
- **Procedural Web Audio Synth:** Laser bolts, missiles, explosions, shield impacts, dash whooshes, EMP blasts, and boss klaxons generated live with zero external audio files.
- **Accessible & Mobile-Ready:** Native `<dialog>` modals, keyboard navigation (`1`/`2`/`3` upgrade draft, `P`/`Esc` pause), low-flash / reduced-motion mode, virtual touch joystick on mobile, and local high-score leaderboard.

## Controls

- **Move:** `W A S D` or `Arrow Keys` (or optional Pointer Follow / mobile virtual stick)
- **Fire Primary:** `Space` / `Left Click` (or toggle Auto-Fire)
- **Nova Dash:** `Shift` / `Right Click` (invulnerability + shockwave)
- **EMP Overdrive:** `E` or `Q` (when 100% charged)
- **Pause:** `P` or `Escape`

## Run Locally

Serve the directory with any static file server:

```bash
npx serve .
```

## Deploy

- **Vercel:** Static deployment (`vercel --prod`) using [`vercel.json`](./vercel.json).
- **GitHub Pages:** Automated via [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml) on pushes to `main`.
