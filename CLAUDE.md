# What's Your Christmas Personality?

A mobile-first, 6-question quiz with a shareable result card. UI copy in simple English.
Deadline: live by 17 Dec 2026.

## Tech
- Static HTML, CSS, vanilla JS. No server, no database, no tracking. Hosted on GitHub Pages.
- Relative asset paths (must work under a GitHub Pages subfolder).
- Open Graph URLs are absolute, based on the final GitHub Pages URL (set once in `js/data.js` → `SITE`).
- `index.html` is the only page to edit. `python3 tools/make-pages.py` writes its OG tags and generates
  `elf/`, `reindeer/`, `santa/`, `grouch/` from it. Re-run after changing `index.html` or `SITE.url`.
- Share images (1200x630) live in `assets/og/`, drawn by `dev/og.html`; re-render with `sh tools/make-og.sh`.
- Challenge links are built from where the site is served (not `SITE.url`), so they work locally too.

## Look: "Christmas game cabinet" (UI) + "Christmas trading card" (result card)
- Colors: green #14573A, red #C8322B, cream #F6EBCF, pink #F39AB0, mustard #E9A93A, ink #1E1A17
- Type: Jersey 15 for all text (UI, card, share images): pixel style but easy to read. Tiny5 only for the "Xmas Arcade" sign.
  On the site, Jersey 15 is only 27px or 54px (its 27-unit pixel grid, so edges stay sharp), with 1px letter spacing
  (2px at 54). Tiny5 sizes are steps of 8. No text shadows.
- The page is a game machine: arcade marquee ("Xmas Arcade"), a dark CRT screen where the quiz runs, and a handheld control deck
  (D-pad moves a cursor, A selects, B goes back; arrow keys and Escape do the same).
- Pixel buttons and panels are 9-slice SVGs from `python3 tools/make-ui.py` (`assets/ui/`). Buttons have an up and a down image,
  so a press drops the face 8px without changing the size. Answer buttons are mustard, green, pink, red by position (decoration, not meaning).
- The result card keeps its trading-card look (wavy frames, sticker badges). See `references/` (inspiration only, do not copy artwork).
- No copyrighted characters (no Grinch, no Mario, etc.).

## 3D stage (default look)
- Everything you could touch is real 3D (machine, gift, card); everything in the game is pixel. Three.js from jsDelivr, pinned in `index.html`.
- `js/scene.js`: machine, snow, camera views (home, dock, gift, card). `js/prize.js`: gift, cube characters, tilting card. `css/stage.css`: layout while `html.is-3d` is set.
- Text stays flat HTML. When docked, 1 world unit = 100 CSS px, so the HTML screen sits exactly on the 3D screen.
- Cube characters are built from the sprites in `assets/characters/`; the back-of-head colors are in `HAIR` in `js/prize.js`.
- The flat cabinet (`css/style.css` alone) is the fallback: reduced motion, no WebGL, windows under 600px tall, or `?flat`. Keep both working.

## Flow
1. Welcome: a neutral elf waving, name input (required, max 12 chars), Start button. Animation never blocks typing.
2. Quiz: one question per screen, tap to advance, back button, 6 Christmas lights as progress.
3. Reveal: a gift box shakes for about 2s, then the character pops out.
4. Result card.
5. Actions: "Save card" (primary, PNG made in the browser), "Challenge a friend" (Web Share API, copy-link fallback), "Play again" (text link).

## Sound
- `js/audio.js`: chiptune carols made live with Web Audio (no audio files): Jingle Bells, Deck the Halls,
  We Wish You a Merry Christmas, Silent Night (all public domain melodies). Music starts when the player presses Start,
  unless they paused it before. The jukebox (music button or the "now playing" label) picks a song and plays or pauses.
- Game sound effects for start, select, move, back, error, gift rattle, lid pop, fanfare (plus sparkle for Golden), save.
  A sound button turns them off. Choices are kept in localStorage (no tracking). Audio pauses while the tab is hidden.

## Challenge loop
- Pages `/elf/`, `/reindeer/`, `/santa/`, `/grouch/`, each with its own OG image.
- Shared link `/elf/?from=Name` shows Welcome with "Name got Chaos Elf. What are you?"
- Treat the name as plain text, never HTML (use `textContent`, never `innerHTML`).

## Characters
A = The Chaos Elf (`elf`), B = The Cozy Reindeer (`reindeer`), C = The Secret Santa (`santa`), D = The Grumpy Grouch (`grouch`).
Placeholder looks: Elf = wild hair, huge grin, holding a messy gift. Reindeer = sleepy smile, scarf, cocoa (dark nose, not red).
Secret Santa = person in a Santa hat, winking, gift hidden behind the back. Grouch = frowning snowman in earmuffs with its own rain cloud.
Pixel art, thick outline, half body. Placeholder sprites live in `assets/characters/` so they can be swapped
(same file name; SVG or PNG; PNGs are drawn without smoothing). `tools/make-sprites.py` regenerates the placeholders.

## Question bank
6 themes, 3 variants each. Pick one variant per theme, shuffle the answer order on screen.
Answers are listed as A / B / C / D.

Christmas Eve
- It's December 24th. You are... wrapping gifts in panic / already in pajamas / delivering a surprise / asking why it's so loud
- It's 11 PM on Christmas Eve. You're... still decorating / half asleep under a blanket / sneaking gifts under the tree / wearing earplugs
- Your Christmas Eve plan? Say yes to everything / movie and hot cocoa / visit someone who's alone / go to bed early

Gifts
- Your gift style? Bought 10 minutes ago / something warm / secretly noted since June / "Here's cash."
- You get a weird gift. You... wear it immediately / say it's cozy / plan a better one for them / ask for the receipt
- Your wrapping skills? Tape everywhere / soft paper, big bow / perfect, with a hidden note / the shop bag is fine

Party
- At the Christmas party, you're... starting a game / near the food / quietly helping / checking the time
- Your party job? Hype person / cookie taster / cleaning up before anyone asks / guarding the exit
- Someone says "group photo!" You... jump in front / sit with your drink / offer to take it / disappear

Music
- A Christmas song starts. You... sing too loud / hum softly / add it to a friend's playlist / skip
- Pick a soundtrack. Remixed carols / slow jazz / your friend's favorite / silence
- Carolers knock. You... join them / listen with a warm mug / hand them snacks / turn off the lights

Decorations
- Your decorations? All of them, at once / soft warm lights / decorating a friend's desk / what decorations?
- Your tree looks like... a glitter explosion / a warm hug / full of friends' memories / it's still in the box
- Pick one item. Confetti cannon / fluffy socks / blank gift tags / "Do Not Disturb" sign

Wish
- Your holiday wish? More chaos / a long nap / happy friends / January
- Santa gives you one thing. A party that never ends / a week in bed / gifts for everyone you love / peace and quiet
- Next Christmas should be... bigger / slower / kinder / shorter

## Scoring
- Most picks wins; on a tie, the later answer wins.
- Four stats (Chaos, Cozy, Giving, Grump): 40 + 10 × number of picks for that type.

## Result card (1080x1350)
Type name, player name, large character (about half the card), four stats, one funny line,
a Christmas greeting, small site URL.
- Variations: 3 color/frame styles, 3 funny lines and 3 greetings per character (kind and playful).
- Rare "Golden" card (about 1 in 20): gold frame and sparkle.
- Variations come from a hash of name + question IDs + answers, so identical input gives an identical card.
- The card is drawn on a canvas (`js/card.js`), so what you see is exactly the PNG that gets saved.

## Quality
Readable contrast, tap targets at least 44px, respect `prefers-reduced-motion`, wait for fonts before exporting the PNG.

## Build order (stop after each step and show a preview)
1. Chaos Elf result card
2. Welcome, quiz, reveal
3. Other three characters and all variations
4. Save and share
5. Deploy (ask before pushing anything)
