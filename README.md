# BackSlang

A 2v2 party game, played on everyone's own phone or by passing one phone around. Every word comes with a
clue: everyday words that, read out loud and played backward, sound like the answer ("pot roast" said in
reverse is "its war tahp"). The Speaker reads the clue smoothly and records it. The Guesser sees the same
clue and works out the word, with the Speaker's recording, flipped forward, as extra help.

No build step. Hosted on Cloudflare Workers: static files from `docs/`, plus `src/worker.js`, a small game server (one Durable Object per room code) for online play. See `wrangler.jsonc`. Run locally with `npx wrangler dev`. Installable to a phone home screen (PWA).

- `docs/index.html`: the whole game client (HTML, CSS, JS)
- `docs/gib.js`: the clue maker. Reverses a phrase's pronunciation (CMU dictionary phonemes) sound by sound and
  covers the reversed sounds with common words that sound the same (`src/vocab.js`, from `tools/vocab.py`).
  Shared by the page, the Worker and the build tools.
- `docs/clues.json`: the clue for every word in `words.json`. `node tools/clues.mjs` makes candidates, then
  `python3 tools/pickclues.py` reads each with eSpeak NG (`tools/espeak.py`), flips the sounds, and keeps the one
  closest to the answer (`tools/flipscore.py`), avoiding clues whose letters read backward spell the answer.
- `src/lexicon.js`: the CMU Pronouncing Dictionary packed small (built by `python3 tools/lexicon.py`), so the
  Worker can spell clues for words players type in (`/api/clue?t=...`)
- `src/worker.js`: room server for online play
- `docs/sw.js`, `manifest.webmanifest`, `icon-*.png`: home screen app support
- `docs/fonts/`: Titan One (bubble letters for the logo, headings and buttons) and Fredoka (body text), served from this site (no Google Fonts request)
- `docs/_headers`: browser cache rules for the static files (long cache for the font and icons)
- All-time stats: every finished word in every mode is counted in localStorage (`bs-stats`). Each phone backs its copy up to the `Stats` Durable Object under a 10-character stats code (`/api/stats/CODE`); phones that share a code add their counts together on the stats screen.

The service worker serves the page network first (falling back to the cached copy after 2.5 seconds
or when offline) and everything else from cache, refreshed in the background. Bump `CACHE` in
`docs/sw.js` when its precache list changes.

## Daily BackSlang

One word or phrase a day (midnight New York time), the same for everyone. The Worker picks it from
`src/daily-words.js` (built by `tools/daily.py`, not served publicly) and sends only its spelled clue
(`/api/daily`). Guesses are checked at `/api/daily/guess`. Since puzzle #8 answers are 3 to 7 syllable names,
titles and sayings from `tools/lists4.py`; puzzles #1 to #7 keep their old answers. The AI voice reading the
answer backward (`/api/daily/audio`, Workers AI text-to-speech) is still there behind "Hear it said backward".

## Words and difficulty

About 3,150 entries in 18 categories, 2 to 8 syllables (one-syllable words were dropped when clues became
written). Every category has Easy, Normal and Hard. Normal is the whole list. `tools/levels.py` writes
`docs/levels.json`: Easy is single words of 2 or 3 syllables, Hard is phrases of 4 or more syllables and anything
of 5 or more. Points mode bets 2 to 7 syllables.

Rebuild order after changing a list: `python3 tools/build.py docs/words.json`, `python3 tools/levels.py`,
`node tools/clues.mjs`, `python3 tools/pickclues.py`, `python3 tools/daily.py` (pip install the wheels in the repo
root, geonamescache, wordfreq and espeakng-loader first).

Players get 5 guesses, a new hint after each miss, a "say it back and flip" helper, stats,
a streak and a share button.

## Settings and extras

Settings (menu or the home screen link) are saved on the phone under `bs-settings`: effects and voice
volume, vibration, starting listening speed, theme (match phone, light, dark), larger text and reduce motion.
First visit shows a short how-to-play walkthrough (`bs-toured` marks it seen). Games on one phone support
2 to 4 players per team, team colors, restart and skip word from the menu. An optional 30 or 60 second guess
timer works on one phone and in online rooms (room setting `timer`). Daily has a give up option
(`giveup: true` on `/api/daily/guess`), which ends the puzzle as a loss.

Also: a one-phone game is saved at the start of each turn (`bs-game`, kept 24 hours) and the home screen
offers to resume it. A tied Points game can play a tie breaker round (one phone, or the host online).
End-of-game awards come from the turn history. Online lobbies show a QR code for the room link
(`docs/qrcode.js`, MIT, loaded only when opened); team members can rename their team, the host can
remove a player, and the host role passes to the next connected player if the host's phone drops.
The host can skip a stuck turn from the menu. The app shows a refresh prompt when a new version is
installed, and the home screen notes when the phone is offline.
