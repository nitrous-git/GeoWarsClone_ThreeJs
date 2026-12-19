# MinimalUI — embedded arcade build

This branch uses the original Java prototype's flow: the live arena behind a compact Play panel, an unobstructed gameplay viewport, and a Game over / Replay panel. There is no site header, footer, main navigation, or separate flight deck. Essential HUD information and the pulse/pause controls float directly over the arena.

Pause (Esc / P) provides resume, sound, settings, controls, fullscreen where the host allows it, and end run. The per-run HUD, stored personal best, combat, health, enemies, weapons, camera modes, audio and VFX remain available. Three.js is loaded directly from the existing bundled version, without a CDN request.

## Itch.io HTML build

There is no transpile or bundle step. Zip the following at the root of the archive (not inside a containing folder):

- `index.html`
- `style.css`
- `src/` (including `src/audio/ThemeSong.mp3`)
- `assets/` (including the vendored Three.js file and texture/font assets)

Upload as an HTML/browser game and choose a landscape viewport (960 × 540 or 1280 × 720 are good starting sizes). Enable the host's fullscreen option as desired. The game adapts to the iframe's available dimensions. Browser autoplay restrictions may require the player's first click before music starts; the theme stays independent of the run state.

For local testing, serve the repository over HTTP, e.g. `python -m http.server 8000` and open `http://localhost:8000/`. Run `npm test` for the game and UI contract tests.
