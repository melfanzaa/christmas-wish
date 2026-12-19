/* Shared data: site config, the four wish keepers, and the questions that build a wish. */
(function () {
  // Root of the site, worked out from this script's own URL so pages in
  // subfolders (/elf/, /dev/) and GitHub Pages subpaths all resolve assets.
  const ROOT = new URL('..', document.currentScript.src).href;

  const SITE = {
    // Final GitHub Pages URL. After changing it, run: python3 tools/make-pages.py
    url: 'https://melfanzaa.github.io/christmas-wish/',
  };

  // Who keeps the wish. Most picks of a letter wins.
  const KEEPERS = {
    A: { id: 'elf', name: 'The Chaos Elf', short: 'Chaos Elf', sprite: 'assets/characters/elf.svg' },            // brave
    B: { id: 'reindeer', name: 'The Cozy Reindeer', short: 'Cozy Reindeer', sprite: 'assets/characters/reindeer.svg' }, // rest
    C: { id: 'santa', name: 'The Secret Santa', short: 'Secret Santa', sprite: 'assets/characters/santa.svg' },    // people
    D: { id: 'grouch', name: 'The Grumpy Grouch', short: 'Grumpy Grouch', sprite: 'assets/characters/grouch.svg' }, // peace
  };

  // Five questions, in this order. Each has four lists, A to D; one answer is drawn from each list,
  // so a second game looks different. The answer becomes part of the wish with a small first letter,
  // or as `say` when the words need to change. Every combination has to read well.
  const QUESTIONS = [
    {
      id: 'leave', q: 'What do you want to leave in 2026?',
      a: [
        ['Playing it safe', 'Waiting for “someday”', { t: 'Fear of looking silly', say: 'the fear of looking silly' }],
        ['Being too busy', 'Late-night scrolling', 'Rushing everything'],
        ['Old grudges', 'Forgetting to reply', 'Bottling things up'],
        ['Overthinking', 'Pleasing everyone', { t: 'Other people’s drama', say: 'other people’s drama' }],
      ],
    },
    {
      id: 'do', q: 'This Christmas, I will…',
      a: [
        ['Make some noise', 'Dance in the kitchen', 'Sing every carol'],
        ['Slow down', 'Stay in pajamas', 'Watch old movies'],
        ['Make new memories', 'Cook a big dinner', 'Go see the lights'],
        ['Keep it simple', 'Put my phone away', 'Take quiet walks'],
      ],
    },
    {
      id: 'who', q: 'Who do you want next to you?',
      a: [
        [{ t: 'New friends', say: 'with new friends' }, { t: 'Everyone I know', say: 'with everyone I know' }],
        [{ t: 'My family', say: 'with my family' }, { t: 'My favorite people', say: 'with my favorite people' }],
        [{ t: 'Someone I miss', say: 'with someone I miss' }, { t: 'Old friends', say: 'with old friends' }],
        [{ t: 'Just me', say: 'by myself' }, { t: 'My pet', say: 'with my pet' }],
      ],
    },
    {
      id: 'plan', q: 'In 2027, I will…',
      a: [
        ['Try the scary thing', 'Start that project', 'Say yes to adventure'],
        ['Rest without guilt', 'Take real days off', 'Sleep before midnight'],
        ['Show up for my people', 'Call home more often', 'Say thank you more'],
        ['Say no more often', 'Protect my peace', 'Spend less time online'],
      ],
    },
    {
      id: 'feel', q: 'And I want to feel…',
      a: [
        ['Brave', 'Alive'],
        ['Calm', 'Recharged'],
        ['Loved', 'Connected'],
        ['Free', 'Light'],
      ],
    },
  ];

  // The sky on the card. Picked from the name and the answers, so friends with the same keeper
  // often get a different picture, and the same game always gives the same one.
  const SCENES = ['night', 'aurora', 'golden'];
  function pickScene(name, answers) {
    let h = 2166136261;
    for (const ch of [name, ...answers].join('|')) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 16), 0x45d9f3b); h ^= h >>> 16;
    return SCENES[(h >>> 0) % SCENES.length];
  }

  // The thing in the globe. It comes from who you want next to you, the third chapter of the story.
  const THINGS = { A: 'tree', B: 'cabin', C: 'mailbox', D: 'lantern' };
  const pickThing = (picks) => THINGS[picks[2].type];

  const LEADS = ['This Christmas, I will', 'In 2027, I will'];

  const say = (o) => o.say || o.t.charAt(0).toLowerCase() + o.t.slice(1);

  // Five picked answers → the two editable lines of the wish.
  function makeWish([, act, who, plan, feel]) {
    return [`${say(act)} ${say(who)}.`, `${say(plan)}, and feel ${say(feel)}.`];
  }

  window.XMAS = { ROOT, SITE, KEEPERS, QUESTIONS, LEADS, SCENES, THINGS, pickScene, pickThing, say, makeWish };
})();
