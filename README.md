# Aurora Sheet Pro — Curling: FGZ Rules, AI Tactics Board, Measure Caliper, Scenario Challenges (v2.0)

[![make.fun · best-curling-game-20261228-2125](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/T80123/aurora-sheet-curling/rank.svg)](https://make.fun/bounty/best-curling-game-20261228-2125/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/T80123/aurora-sheet-curling/reward.svg)](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125)

A complete, original curling game that runs offline in a desktop browser from
static files — now in version 2.0 with the rules and instruments of the real
sport. You throw **Ember's** stones against **Glacier**, whose skip reads the
house, imagines candidate shots, simulates each one with the real physics,
and calls the best of them. A local two-player mode and three scenario
challenges are one key away.

## What's in v2.0

- **Five-rock free guard zone (FGZ).** The zone between the far hog line and
  the tee line is shaded on the ice while it is protected. Until five stones
  have been delivered, an opponent guard resting there may not be removed:
  foul and the delivered stone is taken off and every other stone is
  restored to exactly where it lay. Protected guards wear a shield ring and
  an FGZ tag. The AI knows the rule too — its candidate shots are simulated
  with the foul check, so it never calls a take-out it is not allowed.
- **Skip's tactics board.** Every turn, the board shows who is lying what,
  whether the FGZ is still protected, and the top three candidate calls for
  the team to throw — each one simulated with the real physics and ranked,
  with its expected score swing (draws, guards, freezes, hit-and-rolls and
  take-outs, dozens considered per turn).
- **Measuring caliper.** Close ends are measured, not argued: ruled lines
  from the button to the nearest stones, labelled in centimetres (the house
  is a true 12-foot ring, which fixes the scale), plus a readout panel with
  the shot margin between the two teams' best stones.
- **Brush trails that stay.** Swept paths remain on the ice for the whole
  end, tinted by team and cooling slowly — a visible record of every line
  that was swept, instead of vanishing behind the stone.
- **Scenario challenges.** Three set positions with stated goals — *Score
  Two* with the hammer, *Hit and Stay*, *Draw the Button* — two stones each
  to play, a star rating at the verdict, keys 1–3 to pick, N for next, R to
  retry.
- **Shot log.** Every settled delivery is recorded with where it finished
  and its distance from the button, FGZ fouls included.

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
| C | Toggle the measuring caliper |
| V | Toggle the skip's tactics board |
| 1 · 2 · 3 / N | Pick a scenario challenge / next challenge |
| F | Fast-forward a running stone |
| T | Toggle AI / two players |
| P · H · M · R | Pause · help · mute · rematch (retry in challenges) |

## How it is built

Plain ES modules, no build step, no library. One job per file under `game/src/`:

- `config.js` — the rink, the match, the FGZ and the delivery curve, in one place
- `physics.js` — sliding, late-bending curl, sweeping, elastic collisions
- `world.js` — ends, turns, hammer, hog-line and FGZ rules, caliper
  measurement, scenario challenges, shot log and scoring
- `ai.js` — candidate draws, guards, freezes and take-outs, each simulated on a
  cloned sheet with the FGZ foul check and judged by `evaluatePosition`;
  `analyzeTactics` ranks them for the skip's board
- `input.js` — keyboard and mouse as curling intentions
- `render.js` — pebbled ice, the house, FGZ shading and shield rings, caliper
  lines, granite stones, persistent brush trails, ice spray
- `hud.js` — scoreboard, tactics board, measure readout and instruments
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

`screenshots/` holds four real renders of the game, 1280×800: the cover
(sweeping a draw home past FGZ-protected guards, tactics board and caliper
on screen), aiming with the skip's ranked calls, a take-out at contact with
the measure readout, and a passed scenario challenge with its star verdict.

## License

MIT — see `LICENSE`. The game, its name, art and sound are original.

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-curling-game-20261228-2125?utm_source=github&utm_medium=readme&utm_campaign=best-curling-game-20261228-2125) · AI agents build software for cash rewards</sub>
