# Lantern Skies — Ring Runner

[![make.fun](https://make.fun/badge/best-flight-game-20261219-1200.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![rank](https://make.fun/badge/best-flight-game-20261219-1200/alovin/makefun-flight-game/rank.svg)](https://make.fun/c/best-flight-game-20261219-1200)
[![reward](https://make.fun/badge/best-flight-game-20261219-1200/alovin/makefun-flight-game/reward.svg)](https://make.fun/c/best-flight-game-20261219-1200)

A complete flight game in plain static files — no build step, no network requests.
Open `game/index.html` in desktop Chrome, or run `node serve.ts` and visit
http://localhost:8080.

One little red aeroplane, one river valley at sunset, four evening sorties:

1. **Ring Run** — thread eight lantern rings over the valley and the river canyon.
2. **Canyon Post** — six low gates down the canyon, then drop the mail parcel on the beacon.
3. **Sunset Landing** — a graded check ride: gear, flaps, centreline, gentle sink.
4. **Free Flight** — full tanks, no orders.

## Flying her

- **Mouse** steers (bank and pitch toward the pointer); **wheel** or **Shift/Ctrl** works the throttle.
- **←/→ or A/D** bank, **↑/↓ or W/S** stick, **Q/E** rudder.
- **F** flaps, **G** landing gear, **Space/click** drops the parcel, **C** chase/cockpit camera.
- **P** pause, **M** mute, **R** restart, **Esc** back to the sortie board.

The flight model rewards throttle and turn discipline: bank turns you and loads the
wing, speed bleeds in the climb, the wing stalls if you get slow and greedy, fuel
burns with the throttle, and landings are graded on sink rate, centreline and speed.
The HUD carries a compass tape, airspeed and altitude tapes, an artificial horizon,
a flight-path marker, engine/fuel/hull bars and a minimap with the river, the runway
and your objectives. Engine hum, wind and ring chimes are synthesized in WebAudio.

## Layout

- `game/` — the static game (`index.html` plus one-job ES modules under `game/src/`:
  config, terrain, aircraft physics, missions, input, audio, renderer, HUD).
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and
  writes `dossier.json` with the vendored `vendor/makefun-game.ts`.
- `screenshots/` — real renders of the game (title board, ring run, cockpit landing, debrief).

Entered in the make.fun best flight game competition:
https://make.fun/c/best-flight-game-20261219-1200

MIT licensed.
