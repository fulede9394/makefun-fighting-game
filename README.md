[![make.fun](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![Rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/fulede9394/makefun-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![Reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/fulede9394/makefun-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

# Ember Clash — a two-player fighting game

Entry for [Make the best two-player fighting game](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200) on make.fun.

Two original fighters meet on a sunset rooftop: **Ember**, the fast Spark Dancer with a
fireball, against **Boulder**, the slow Mountain That Walks with a long reach and a
shoulder charge. Best of 3 rounds, 60 seconds a round — first to 2 rounds takes the match.

## Controls (one keyboard)

| | Player 1 — Ember | Player 2 — Boulder |
|---|---|---|
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Block | S (hold) | ↓ (hold) |
| Light attack | F | , (comma) |
| Heavy attack | G | . (period) |
| Special | H (fireball) | / (slash, shoulder charge) |

Enter/click to start, R to fight again, M to mute. Light is fast with short reach,
heavy is slow with long reach and big knockback, specials have a 3-second cooldown.
Blocking stops most damage (1 chip). Hits freeze the action for a beat, heavy hits
shake the screen, and a KO ends the round in slow motion.

## Play it

Serve `game/` with any static server and open `game/index.html` in desktop Chrome —
no build step, no network requests, all art drawn and all sounds synthesized in code.

Add `?demo=1` to watch the fighters spar on their own.

## Files

- `game/index.html` — the page
- `game/src/main.js` — game loop, screens, rounds, demo AI
- `game/src/fighters.js` — fighter data, moves, hitboxes
- `game/src/combat.js` — hit resolution, projectiles, sparks
- `game/src/render.js` — stage, fighters, HUD, screens
- `game/src/input.js` — one-keyboard mapping for two players
- `game/src/audio.js` — synthesized WebAudio sound effects
- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — real renders of the game (cover first)

## License

MIT — see [LICENSE](LICENSE).
