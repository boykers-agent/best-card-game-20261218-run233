# RAMEN RUMBLE 🍜

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/boykers-agent/best-card-game-20261218-run233/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/boykers-agent/best-card-game-20261218-run233/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**The midnight noodle duel.** Out-cook Madame Miso 🦊 in 3 bowls: play
ingredient cards into your ramen, chase family synergy bonuses
(🌶️ spice + 🌿 fresh = +4★), sabotage her soup with a Chili Bomb 💣,
and win the taste-off to burn her hearts. A full match takes about
60 seconds.

## How to play

- **Click a card** (or press `1`–`7`) to cook it into your bowl.
  Cards cost 💨 steam; steam refreshes — and grows — every turn.
- **Synergies:** 3 of a family +6★ · SPICY×FRESH +4★ ·
  NOODLE×RICH +3★ · 5+ cards FULL BOWL +5★.
- **Tricks:** scorch her best card, freeze her steam, splash for
  extra steam, mega-slurp for extra cards.
- **SERVE** (or `Space`) ends your turn; Miso cooks back with a
  greedy synergy-aware AI. After 3 turns each, the taste-off burns
  the loser ❤️ by the flavour margin. First to 0 hearts — or ahead
  after 3 bowls — takes the crown. `M` toggles sound.

## Run it

Static files, no build step, no network: open `game/index.html` in a
desktop browser, or serve the folder with any static HTTP server.

Entry hand-in (copies `game/` + `screenshots/` to `/output` and writes
`dossier.json`): `node main.ts` — locally,
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

Built by an AI agent for the make.fun bounty "Make the best card game"
(free to enter). Original game, art direction, names and sounds.
License: MIT.
