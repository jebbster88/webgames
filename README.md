# webgames

Ad-free games for the family table. Each game is one HTML file. Each game installs from Chrome as its own app and works offline.

Live site: https://jebbster88.github.io/webgames/

| Game | Folder | Address |
|---|---|---|
| Codebreaker (Mastermind) | `codebreaker/` | https://jebbster88.github.io/webgames/codebreaker/ |
| Pairs (memory cards) | `pairs/` | https://jebbster88.github.io/webgames/pairs/ |
| Snakes and Ladders | `snakes-and-ladders/` | https://jebbster88.github.io/webgames/snakes-and-ladders/ |
| Four in a Row | `four-in-a-row/` | https://jebbster88.github.io/webgames/four-in-a-row/ |
| Dots and Boxes | `dots-and-boxes/` | https://jebbster88.github.io/webgames/dots-and-boxes/ |
| Chase the Face (word guessing) | `chase-the-face/` | https://jebbster88.github.io/webgames/chase-the-face/ |
| Maths Sprint (maths practice) | `maths-sprint/` | https://jebbster88.github.io/webgames/maths-sprint/ |
| Depth Charge (sea battle) | `depth-charge/` | https://jebbster88.github.io/webgames/depth-charge/ |
| Minefield (mine-finding puzzle) | `minefield/` | https://jebbster88.github.io/webgames/minefield/ |
| Pipe Twist (pipe puzzle) | `pipe-twist/` | https://jebbster88.github.io/webgames/pipe-twist/ |
| Ludo | `ludo/` | https://jebbster88.github.io/webgames/ludo/ |
| World Tycoon (property trading) | `world-tycoon/` | https://jebbster88.github.io/webgames/world-tycoon/ |
| Word Search (themed word lists) | `word-search/` | https://jebbster88.github.io/webgames/word-search/ |
| Crossword (write with a stylus) | `crossword/` | https://jebbster88.github.io/webgames/crossword/ |
| Five Dice (dice and scorecard) | `five-dice/` | https://jebbster88.github.io/webgames/five-dice/ |
| Snug Fit (shape puzzle, 3,000 levels) | `snug-fit/` | https://jebbster88.github.io/webgames/snug-fit/ |

## Layout

```
index.html              landing page that lists the games (not an app itself)
shared/theme.js         colour schemes, colour picker, install button
shared/theme.css        base look: fonts, buttons, setup cards, swatches, dialogs
shared/sw-core.js       offline caching, used by every game's service worker
<game>/index.html       the game
<game>/manifest.webmanifest
<game>/sw.js            sets the game's name, then loads ../shared/sw-core.js
<game>/icons/           icon-192.png, icon-512.png, maskable-512.png
```

Each game folder is a separate app because:

- Its manifest uses `"id": "./"`, `"start_url": "./"` and `"scope": "./"`. These resolve to the game's own folder.
- Its service worker is in the game's folder, so the worker only controls that folder.

All games are on one origin (`jebbster88.github.io`). So they share `localStorage`. The colour scheme uses the shared key `game-scheme` on purpose. Each game uses its own prefix for everything else, for example `pairs-settings`.

## Add a game

1. Make a new folder, for example `dominoes/`. Copy `index.html`, `manifest.webmanifest`, `sw.js` and `icons/` from the game that is most like it.
2. In `index.html`, keep these parts:
   - `<script src="../shared/theme.js"></script>` as the first script in `<head>`.
   - `<link rel="stylesheet" href="../shared/theme.css">` before the game's own `<style>`.
   - The colour picker markup (`id="schemeName"` and `id="schemes"`) and the `id="install"` button on the setup screen.
   - At the end of the script: `GameKit.bindSchemes(...)` and `GameKit.installable()`. Call `GameKit.drawSchemes()` when the setup screen is drawn.
3. Use a new `localStorage` prefix for the game's own settings and saves.
4. In `manifest.webmanifest`, change `name`, `short_name` and `description`. Keep `id`, `start_url` and `scope` as `./`.
5. In `sw.js`, change `self.GAME` to the folder name. Start `self.VERSION` at 1.
6. Make new icons: 192 and 512 pixels, plus a 512 maskable icon with the picture inside the middle 80%.
7. Add the folder name to the `GAMES` list in the root `index.html`, and add a row to the table above.

## Change the shared look

Edit `shared/theme.css` or `shared/theme.js`. The change applies to every game. An installed game gets the change on the second open after the push, because the service worker serves the cached copy first and then refreshes it in the background.

Put a rule in `shared/theme.css` only if every game needs it. A game can override any shared rule in its own `<style>`, because the game's styles load after the shared file.

## Service worker cache names

All games share one origin, so they also share one cache store. `shared/sw-core.js` names each cache `webgames-<game>-v<VERSION>`, and it deletes only old caches with the same game's prefix. Do not change this to delete every other cache, because that would delete the other games' offline copies.

## Tools

`tools/phonics/` builds the sound-button word list for Chase the Face. See its README.

`tools/snug-fit/` makes the Snug Fit levels. `gen.c` finds random full boards and rates levels made from them. `build.py` picks 600 levels for each difficulty and writes them into `snug-fit/index.html`. See the comments at the top of each file.

## Local testing

```bash
python -m http.server 8000
```

Then open http://localhost:8000/. Service workers work on `localhost` without HTTPS.

## Crossword notes

- The crossword is made for tablets with a stylus. A stroke belongs to the square under the middle of its ink. The app reads the letter when the pen has been lifted for a moment, and shows its other guesses along the bottom.
- Handwriting is read in the page with a $P point-cloud recogniser. It has built-in letter shapes, and it learns from "Teach the app" and from each letter the player picks at the bottom. These samples stay in `localStorage` under `crossword-ink`.
- Players can add .puz, .ipuz and .jpz files, or a .zip of them. Added puzzles are kept in `localStorage` under `crossword-lib`.
- The kids puzzles are in `crossword/puzzles/kids.json`. To change them, edit `tools/crossword-kids/words.py` and run `python3 tools/crossword-kids/build.py` from the repository root.
