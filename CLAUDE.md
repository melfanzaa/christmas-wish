# Make a Christmas Wish

Live at https://melfanzaa.github.io/christmas-wish/ (repo `melfanzaa/christmas-wish`).
Started as "What's Your Christmas Personality?"; the local folder still has that name.

A mobile-first game: answer 5 small questions, edit the wish they build, unwrap it, and share it as a Story card. UI copy in simple English.
Deadline: live by 17 Dec 2026.

## Tech
- Static HTML, CSS, vanilla JS. No server, no database, no tracking. Hosted on GitHub Pages.
- Relative asset paths (must work under a GitHub Pages subfolder).
- Open Graph URLs are absolute, based on the final GitHub Pages URL (set once in `js/data.js` → `SITE`).
- `index.html` is the only page to edit. `python3 tools/make-pages.py` writes its OG tags and generates
  `elf/`, `reindeer/`, `santa/`, `grouch/` from it. Re-run after changing `index.html` or `SITE.url`.
- Share images (1200x630) live in `assets/og/`, drawn by `dev/og.html`; re-render with `sh tools/make-og.sh`.
- Challenge links are built from where the site is served (not `SITE.url`), so they work locally too.

## Look: "Christmas game cabinet" (UI) + premium snow globe (wish card)
- Colors: green #14573A, red #C8322B, cream #F6EBCF, pink #F39AB0, mustard #E9A93A, ink #1E1A17
- Type: Jersey 15 for all text (UI, card, share images): pixel style but easy to read. Tiny5 only for the "Xmas Arcade" sign.
  On the site, Jersey 15 is only 27px or 54px (its 27-unit pixel grid, so edges stay sharp), with 1px letter spacing
  (2px at 54). Tiny5 sizes are steps of 8. No text shadows.
- The page is a game machine: arcade marquee ("Xmas Arcade"), a dark CRT screen where the quiz runs, and a handheld control deck
  (D-pad moves a cursor, A selects, B goes back; arrow keys and Escape do the same).
- Pixel buttons and panels are 9-slice SVGs from `python3 tools/make-ui.py` (`assets/ui/`). Buttons have an up and a down image,
  so a press drops the face 8px without changing the size. Answer buttons are mustard, green, pink, red by position (decoration, not meaning).
- The wish card is the calm, premium part: dark night, gold, a rendered snow globe. The wish is set in Libre Caslon Display; Jersey 15 only for the lead-ins and the name plate.
- `references/` is inspiration only, do not copy artwork.
- No copyrighted characters (no Grinch, no Mario, etc.).

## 3D stage (default look)
- Everything you could touch is real 3D (machine, gift, card); everything in the game is pixel. Three.js from jsDelivr, pinned in `index.html`.
- `js/scene.js`: machine, snow, camera views (home, dock, gift, card). `js/prize.js`: gift, live snow globe, tilting card. `js/globe.js`: the globe itself, shared with the card photos. `css/stage.css`: layout while `html.is-3d` is set.
- Text stays flat HTML. When docked, 1 world unit = 100 CSS px, so the HTML screen sits exactly on the 3D screen.
- Cube characters are built from the sprites in `assets/characters/`; the back-of-head colors are in `HAIR` in `js/prize.js`.
- The flat cabinet (`css/style.css` alone) is the fallback: reduced motion, no WebGL, windows under 600px tall, or `?flat`. Keep both working.

## Flow
1. Welcome: the machine, a neutral elf waving, and only a Start button. Then "The letter": a busy little letter room (`room()` in `js/story.js`)
   where the elf says one last wish has no name on it. A tap shows the profile card, exactly in the middle of the screen: name (required, max 12 chars)
   and one of 5 coats (`COATS`), which the player wears through the whole story. The elf hands over the bag, and chapter one starts.
   Keep the room busy at the edges and calm behind the card.
2. "The Last Wish": five chapters (snow, window, door, road, star). Each opens with a pixel scene, its title and one line; a tap shows
   the question (leave, do, who, plan, feel); the answer then changes the scene, with one more line that goes on by itself.
   Back button, 6 Christmas lights, one per chapter (the sixth is the wish). The story is told as "I", like the wish.
3. The wish: two editable lines, "This Christmas, I will…" and "In 2027, I will…" (max 60 characters each, at least one filled).
4. Reveal: a gift lands ("Saying goodbye to <first answer>…") and the player shakes it open: by shaking the phone, tapping the gift,
   or the "Shake it!" button (5 taps, and taps while it is still falling count; it opens by itself after 3 seconds without input). iPhones ask for motion access
   when "Make my wish" is pressed. Motion needs https, so it can't be tried on a phone over local Wi-Fi. The flat version shakes by itself. Then a snow globe rises out with the player's name on its plate.
5. Wish card, then: "Share to Story" (opens the phone's share menu with the picture, and copies the invite link for a link sticker),
   "Invite a friend", "Save image", "Start over". On computers, the main button is "Save image".
   A website cannot open Instagram's Story editor directly. Inside Instagram's own browser, saving shows the picture to hold and save.

## Sound
- `js/audio.js`: chiptune carols made live with Web Audio (no audio files): Jingle Bells, Deck the Halls,
  We Wish You a Merry Christmas, Silent Night (all public domain melodies). Music starts when the player presses Start,
  unless they paused it before. The jukebox (music button or the "now playing" label) picks a song and plays or pauses.
- Game sound effects for start, select, move, back, error, gift rattle, lid pop, fanfare, sparkle, save.
  A sound button turns them off. Choices are kept in localStorage (no tracking). Audio pauses while the tab is hidden.

## Invite loop
- Pages `/elf/`, `/reindeer/`, `/santa/`, `/grouch/`, each with its own OG image.
- Shared link `/elf/?from=Name` shows Welcome with "Name made a wish. What's yours?" The wish itself is never in the link.
- Treat the name and the wish as plain text, never HTML (use `textContent`, never `innerHTML`). Nothing is sent to a server; only the name goes in the invite link.

## Characters (the wish keepers)
A = The Chaos Elf (`elf`), B = The Cozy Reindeer (`reindeer`), C = The Secret Santa (`santa`), D = The Grumpy Grouch (`grouch`).
Placeholder looks: Elf = wild hair, huge grin, holding a messy gift. Reindeer = sleepy smile, scarf, cocoa (dark nose, not red).
Secret Santa = person in a Santa hat, winking, gift hidden behind the back. Grouch = frowning snowman in earmuffs with its own rain cloud.
Pixel art, thick outline, half body. Placeholder sprites live in `assets/characters/` so they can be swapped
(same file name; SVG or PNG; PNGs are drawn without smoothing). `tools/make-sprites.py` regenerates the placeholders.

## Story scenes
`js/story.js`: words in `CHAPTERS`, drawings in `SCENES`, all made from code on one small canvas (1 drawn pixel = 3 CSS px, about 15 frames
a second). The people from the "who" answer walk along in chapters 4 and 5, and every "leave" answer has its own little picture (`ITEMS`).
When an answer in `js/data.js` changes, update `PARTY` and `ITEMS` too. See every scene at once at `dev/story.html`.
Reduced motion: still pictures, no typing, and every line waits for a tap.

## Questions
In `js/data.js` (`QUESTIONS`). Each question has lists A to D; one answer is drawn from each list and the order is shuffled.
Answers 2 to 5 are joined into the wish by `makeWish()`, so every combination has to read well as a sentence.

## Scoring
Most picks of a letter chooses the keeper; on a tie, the later answer wins. A = brave, B = rest, C = people, D = peace.

## Wish card (1080x1920, for Stories)
- Drawn on a canvas by `js/wish-card.js` over a photo in `assets/wish/<keeper>-<scene>-<thing>.jpg`. What you see is exactly the PNG that gets shared.
- 48 designs: 4 keepers x 3 skies (`night`, `aurora`, `golden`) x 4 things in the globe (tree, cabin, mailbox, lantern).
  The thing comes from the "who" answer (`pickThing()`, A to D); `buildThing()` in `js/globe.js` builds it from cubes.
  Colors are in `MOOD` (`js/globe.js`); `pickScene()` in `js/data.js`
  picks the sky from the name and the answers, so the same game always gives the same card. The 3D globe uses the same colors.
- No words in the top and bottom 250px, where Story buttons sit. Long wishes shrink to fit.
- Credit under the globe: "Created by @melfanzaa" (`CREDIT` in `js/wish-card.js`).
- Photos are rendered by `node tools/make-globes.mjs` from `dev/globe.html`; re-run after changing a sprite or `js/globe.js`.
  Preview with your own words at `dev/wish.html`.

## Quality
Readable contrast, tap targets at least 44px, respect `prefers-reduced-motion`, wait for fonts before exporting the PNG.

## Build order (stop after each step and show a preview)
1. Chaos Elf result card
2. Welcome, quiz, reveal
3. Other three characters and all variations
4. Save and share
5. Deploy (ask before pushing anything)
