# emberfall-rescue-entry-1

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/prima1999/emberfall-rescue-entry-1/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/prima1999/emberfall-rescue-entry-1/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

**Emberfall Rescue** is an original browser flight game about the ER-9 Petrel, a twin-prop amphibian rescuing a volcanic archipelago. Skim the bay to scoop water, douse the Tern Village fire line, thread ash rings with supply kits, find a night raft under your searchlight, then land on runway 04 to refuel and repair. The chase and cockpit views carry a dense rescue HUD: compass tape, airspeed and altitude tapes, objective bearing, archipelago radar, throttle, fuel, water tank, hull, flaps, gear, cargo and wind.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open `http://localhost:8080` in desktop Chrome. Controls: W/S climb and descend, A/D bank, Shift/Ctrl throttle, mouse hold to steer, Space drops water or a supply kit, F flaps, G gear, C cockpit view, 1–5 rescue checkpoints, P pause, R restart, M mute, H help.

## Hand in the dossier

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json` with the kit dossier library in `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
