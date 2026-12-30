# Aurora Sheet — Curling

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/T80123/aurora-sheet-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/T80123/aurora-sheet-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete, original curling game that runs offline in a desktop browser from
static files. You throw **Ember's** stones against **Glacier**, whose skip reads
the house, imagines candidate shots, simulates each one with the real physics,
and calls the best of them. A local two-player mode is one key away.

Six ends, six stones a team each end, an extra end if tied. The hammer (last
stone) passes to the team that did not score; a blank end keeps it. Only one
team scores an end — one point per stone nearer the button than the rival's
best. Stones that stop short of the far hog line untouched are removed, stones
past the back line or across a sideline leave play, and the ice itself changes
a little every end, so last end's draw weight is this end's lesson.

## Play

```sh
node serve.ts        # then open http://localhost:8080
```

Any static file server pointed at `game/` works too. The game makes no network
requests: every script is a file under `game/`, all art is drawn on canvas, and
all sound is synthesised with WebAudio.

## Controls

| Input | What it does |
| --- | --- |
| Mouse | Aim the delivery (the dotted line is the honest path on empty ice) |
| ↑ / ↓ | Trim the aim |
| Q / E (or ← / →) | Set the turn — more turn, more curl, bending late |
| Hold Space / mouse | Charge the weight: guard → draw → take-out on the meter |
| Release | Deliver the stone |
| Hold Space / mouse while it runs | Sweep: longer and straighter, until the sweepers tire |
| F | Fast-forward a running stone |
| T | Toggle AI / two players |
| P · H · M · R | Pause · help · mute · rematch |

## How it is built

Plain ES modules, no build step, no library. One job per file under `game/src/`:

- `config.js` — the rink, the match and the delivery curve, in one place
- `physics.js` — sliding, late-bending curl, sweeping, elastic collisions
- `world.js` — ends, turns, hammer, hog-line rule and scoring
- `ai.js` — candidate draws, guards, freezes and take-outs, each simulated on a
  cloned sheet and judged by `evaluatePosition`
- `input.js` — keyboard and mouse as curling intentions
- `render.js` — pebbled ice, the house, granite stones, brush trail, ice spray
- `hud.js` — scoreboard (end, hammer, score, stones in hand) and instruments
- `audio.js` — synthesised rumble, clack, brush swish and scoring chime
- `shots.js` — the four screenshot scenes (`?shot=cover|aim|takeout|score`),
  staged from real match positions and played forward with the real physics
- `random.js` — seeded RNG, so a seed fixes the ice and the AI
- `main.js` — boot, the fixed-step loop, screens and the AI's delivery ritual

`main.ts` at the repository root hands the entry in: it copies `game/` and
`screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes
`dossier.json` with the vendored `vendor/makefun-game.ts`, unchanged from the
competition kit.

## Screenshots

`screenshots/` holds four real renders of the game in a browser, 1280×800:
the cover (end five, sweeping a draw into a crowded house), aiming with the
curl line and weight meter, a take-out at contact, and an end summary with the
counting stone ringed in gold.

## License

MIT — see `LICENSE`. The game, its name, art and sound are original.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
