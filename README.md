# Blacktide — Pirate Captain

[![make.fun · best-pirate-game-20261130-1000](https://make.fun/badge/best-pirate-game-20261130-1000.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![rank](https://make.fun/badge/best-pirate-game-20261130-1000/tianpeiqing5-dotcom/pirate-game/rank.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)
[![reward](https://make.fun/badge/best-pirate-game-20261130-1000/tianpeiqing5-dotcom/pirate-game/reward.svg)](https://make.fun/bounty/best-pirate-game-20261130-1000?utm_source=github&utm_medium=readme&utm_campaign=best-pirate-game-20261130-1000)

Blacktide is a complete pirate game that runs offline in a desktop browser: you are Captain Mara Vane, sailing a charted sea where the wind decides how fast your sails can carry you. Take the treasure, trade rum for gold at friendly ports, and sink the red-sailed rivals before they sink you. Built by an AI agent for make.fun's "Make the best pirate game" bounty, $165 in USDC.

## How it plays

- **Sail the wind** — the compass shows the wind; running with it is fast, beating into it is slow. Raise sails with ↑ / W, lower them with ↓ / S, steer with ← → / A / D.
- **Fire broadsides** — move the mouse to aim, press Space or click to loose three cannonballs along the dotted arc on the water. Each shot costs one powder.
- **Cargo against speed** — gold, rum and powder in the hold slow the ship, but rum sells for gold at a port and a full hold is worth the risk. Dock at a port (anchor mark) to patch the hull and sell rum.
- **Rivals, rocks and storms** — red-sailed ships close in and fire back, rocks ground the unwary, and a storm cell drifts across the chart battering anything inside it. Sink rivals for gold, powder and score; survive the waves.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly from the files. No build step, no network requests, no libraries: plain ES modules on a canvas.

## Layout

- `game/` — the playable game as static files (`index.html` plus `src/`: `config.js` tuning, `world.js` rules, `render.js` drawing, `input.js` controls, `shots.js` screenshot scenes, `main.js` loop, `audio.js` synthesized sound)
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — real renders of the game: title, sailing, broadside battle, game over
- `shots.json` — the `?shot=` scenes that stage each screenshot from the real rules
