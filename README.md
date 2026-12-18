# Emberfall Duels

[![make.fun bounty](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/gahgul/emberfall-duels/rank.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/gahgul/emberfall-duels/reward.svg)](https://make.fun/c/best-card-game-20261218-0000)

An original browser card battler built for the [make.fun best card game bounty](https://make.fun/c/best-card-game-20261218-0000).

Climb a **three-duel ladder** — Vex the Ashen Duelist, Morvain of the Drowned Court,
then the Ember Tyrant. Spend energy to summon creatures from four suits —
Ember ▲, Tide ●, Thorn ◆, Star ★ — chain the same suit for **Resonance +1/+1**,
hide behind **Guard**, **Pierce** through blockers, drain life, spark the enemy hero,
and read each rival's declared intent before it strikes. Win a duel and **draft one of
three cards** into your deck for the next, harder rival. First hero to fall loses.

## Play

Static files, no build step, no network:

```sh
node serve.ts   # then open http://localhost:8080
```

Or serve `game/` with any static HTTP server and open `game/index.html`.

- Click a glowing card in your hand to play it.
- Click a ready creature, then click its target (creature or hero).
- Enter / Space ends your turn, Esc deselects.

## Layout

- `game/` — the game itself (`index.html`, `styles.css`, `src/` modules split by job:
  `cards.js` pool, `state.js` rules + AI, `render.js` DOM, `fx.js` embers/sound, `main.js` input)
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the output and
  writes `dossier.json` with the vendored make.fun library
- `screenshots/` — table, title, draft reward and victory, rendered from the game's own code

MIT licensed.
