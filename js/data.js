/* Shared data: site config, palette, characters and card variations. */
(function () {
  // Root of the site, worked out from this script's own URL so pages in
  // subfolders (/elf/, /dev/) and GitHub Pages subpaths all resolve assets.
  const ROOT = new URL('..', document.currentScript.src).href;

  const SITE = {
    // Final GitHub Pages URL. After changing it, run: python3 tools/make-pages.py
    url: 'https://melfanzaa.github.io/christmas-personality/',
    // Short form printed on the card.
    label: 'melfanzaa.github.io/christmas-personality',
  };

  const C = {
    green: '#14573A',
    red: '#C8322B',
    cream: '#F6EBCF',
    pink: '#F39AB0',
    mustard: '#E9A93A',
    ink: '#1E1A17',
    // Text-only tints, measured on cream #F6EBCF: redText 5.65:1, inkSoft 6.71:1.
    redText: '#AD2A24',
    inkSoft: '#5A4F45',
    gold: '#E9A93A',
    goldDeep: '#B97A16',
    goldLight: '#FFE08A',
  };

  // Stat order on the card. `type` is the answer letter that feeds it.
  const STATS = [
    { key: 'chaos', label: 'Chaos', type: 'A' },
    { key: 'cozy', label: 'Cozy', type: 'B' },
    { key: 'giving', label: 'Giving', type: 'C' },
    { key: 'grump', label: 'Grump', type: 'D' },
  ];

  const CHARACTERS = {
    A: {
      id: 'elf',
      name: 'The Chaos Elf',
      short: 'Chaos Elf',
      sprite: 'assets/characters/elf.svg',
      // 3 color/frame styles. frame: wavy | scallop | ticket
      styles: [
        { bg: C.green, bgStripe: '#0F4A31', window: C.red, titleShadow: C.red, sparkle: C.mustard, footer: C.cream, frame: 'wavy' },
        { bg: C.red, bgStripe: '#B12A24', window: C.green, titleShadow: C.pink, sparkle: C.pink, footer: C.cream, frame: 'scallop' },
        { bg: C.pink, bgStripe: '#EB8BA2', window: C.mustard, titleShadow: C.mustard, sparkle: C.cream, footer: C.ink, frame: 'ticket' },
      ],
      lines: [
        'Has wrapped the tape dispenser. Twice.',
        'Runs on cookies, glitter and zero plans.',
        'Turns every ‘quick visit’ into a party.',
      ],
      greetings: [
        'Merry Chaos-mas!',
        'Have a loud, sparkly Christmas!',
        'Jingle all the way!',
      ],
    },
    B: {
      id: 'reindeer',
      name: 'The Cozy Reindeer',
      short: 'Cozy Reindeer',
      sprite: 'assets/characters/reindeer.svg',
      styles: [
        { bg: C.mustard, bgStripe: '#DD9C2C', window: C.green, titleShadow: C.mustard, sparkle: C.cream, footer: C.ink, frame: 'scallop' },
        { bg: C.green, bgStripe: '#0F4A31', window: C.pink, titleShadow: C.pink, sparkle: C.cream, footer: C.cream, frame: 'wavy' },
        { bg: C.red, bgStripe: '#B12A24', window: C.red, titleShadow: C.red, sparkle: C.mustard, footer: C.cream, frame: 'ticket' },
      ],
      lines: [
        'Has a blanket for every mood.',
        'Will trade one cookie for one nap.',
        'Thinks ‘one more episode’ is a plan.',
      ],
      greetings: [
        'Stay warm and cozy!',
        'Have a slow, snuggly Christmas!',
        'Cocoa up, it’s Christmas!',
      ],
    },
    C: {
      id: 'santa',
      name: 'The Secret Santa',
      short: 'Secret Santa',
      sprite: 'assets/characters/santa.svg',
      styles: [
        { bg: C.red, bgStripe: '#B12A24', window: C.mustard, titleShadow: C.mustard, sparkle: C.cream, footer: C.cream, frame: 'ticket' },
        { bg: C.green, bgStripe: '#0F4A31', window: C.pink, titleShadow: C.red, sparkle: C.cream, footer: C.cream, frame: 'scallop' },
        { bg: C.mustard, bgStripe: '#DD9C2C', window: C.green, titleShadow: C.pink, sparkle: C.mustard, footer: C.ink, frame: 'wavy' },
      ],
      lines: [
        'Knew your favorite color before you did.',
        'Has a gift list for the gift list.',
        'Leaves notes that make people happy-cry.',
      ],
      greetings: [
        'Shhh… Merry Christmas!',
        'Kindness is the best gift!',
        'Something nice is on its way!',
      ],
    },
    D: {
      id: 'grouch',
      name: 'The Grumpy Grouch',
      short: 'Grumpy Grouch',
      sprite: 'assets/characters/grouch.svg',
      styles: [
        { bg: C.ink, bgStripe: '#2A2420', window: C.green, titleShadow: C.pink, sparkle: C.cream, footer: C.cream, frame: 'wavy' },
        { bg: C.green, bgStripe: '#0F4A31', window: C.red, titleShadow: C.red, sparkle: C.pink, footer: C.cream, frame: 'scallop' },
        { bg: C.pink, bgStripe: '#EB8BA2', window: C.mustard, titleShadow: C.mustard, sparkle: C.cream, footer: C.ink, frame: 'ticket' },
      ],
      lines: [
        'Loves you. Hates the noise.',
        'Fine with Christmas. From a distance.',
        'Secretly enjoys it. Will deny everything.',
      ],
      greetings: [
        'Merry Christmas. Quietly.',
        'Happy holidays, I guess.',
        'See you in January!',
      ],
    },
  };

  // Every type's name and page, even before its card styles exist (step 3).
  const TYPES = {
    A: { id: 'elf', name: 'The Chaos Elf', short: 'Chaos Elf' },
    B: { id: 'reindeer', name: 'The Cozy Reindeer', short: 'Cozy Reindeer' },
    C: { id: 'santa', name: 'The Secret Santa', short: 'Secret Santa' },
    D: { id: 'grouch', name: 'The Grumpy Grouch', short: 'Grumpy Grouch' },
  };

  // 6 themes × 3 variants. Answers are always written A, B, C, D (the type they count for);
  // the quiz shuffles their order on screen.
  const THEMES = [
    {
      theme: 'Christmas Eve',
      variants: [
        { id: 'eve-1', q: 'It’s December 24th. You are…', a: ['Wrapping gifts in panic', 'Already in pajamas', 'Delivering a surprise', 'Asking why it’s so loud'] },
        { id: 'eve-2', q: 'It’s 11 PM on Christmas Eve. You’re…', a: ['Still decorating', 'Half asleep under a blanket', 'Sneaking gifts under the tree', 'Wearing earplugs'] },
        { id: 'eve-3', q: 'Your Christmas Eve plan?', a: ['Say yes to everything', 'Movie and hot cocoa', 'Visit someone who’s alone', 'Go to bed early'] },
      ],
    },
    {
      theme: 'Gifts',
      variants: [
        { id: 'gift-1', q: 'Your gift style?', a: ['Bought 10 minutes ago', 'Something warm', 'Secretly noted since June', '“Here’s cash.”'] },
        { id: 'gift-2', q: 'You get a weird gift. You…', a: ['Wear it immediately', 'Say it’s cozy', 'Plan a better one for them', 'Ask for the receipt'] },
        { id: 'gift-3', q: 'Your wrapping skills?', a: ['Tape everywhere', 'Soft paper, big bow', 'Perfect, with a hidden note', 'The shop bag is fine'] },
      ],
    },
    {
      theme: 'Party',
      variants: [
        { id: 'party-1', q: 'At the Christmas party, you’re…', a: ['Starting a game', 'Near the food', 'Quietly helping', 'Checking the time'] },
        { id: 'party-2', q: 'Your party job?', a: ['Hype person', 'Cookie taster', 'Cleaning up before anyone asks', 'Guarding the exit'] },
        { id: 'party-3', q: 'Someone says “group photo!” You…', a: ['Jump in front', 'Sit with your drink', 'Offer to take it', 'Disappear'] },
      ],
    },
    {
      theme: 'Music',
      variants: [
        { id: 'music-1', q: 'A Christmas song starts. You…', a: ['Sing too loud', 'Hum softly', 'Add it to a friend’s playlist', 'Skip'] },
        { id: 'music-2', q: 'Pick a soundtrack.', a: ['Remixed carols', 'Slow jazz', 'Your friend’s favorite', 'Silence'] },
        { id: 'music-3', q: 'Carolers knock. You…', a: ['Join them', 'Listen with a warm mug', 'Hand them snacks', 'Turn off the lights'] },
      ],
    },
    {
      theme: 'Decorations',
      variants: [
        { id: 'deco-1', q: 'Your decorations?', a: ['All of them, at once', 'Soft warm lights', 'Decorating a friend’s desk', 'What decorations?'] },
        { id: 'deco-2', q: 'Your tree looks like…', a: ['A glitter explosion', 'A warm hug', 'Full of friends’ memories', 'It’s still in the box'] },
        { id: 'deco-3', q: 'Pick one item.', a: ['Confetti cannon', 'Fluffy socks', 'Blank gift tags', '“Do Not Disturb” sign'] },
      ],
    },
    {
      theme: 'Wish',
      variants: [
        { id: 'wish-1', q: 'Your holiday wish?', a: ['More chaos', 'A long nap', 'Happy friends', 'January'] },
        { id: 'wish-2', q: 'Santa gives you one thing.', a: ['A party that never ends', 'A week in bed', 'Gifts for everyone you love', 'Peace and quiet'] },
        { id: 'wish-3', q: 'Next Christmas should be…', a: ['Bigger', 'Slower', 'Kinder', 'Shorter'] },
      ],
    },
  ];

  window.XMAS = { ROOT, SITE, C, STATS, CHARACTERS, TYPES, THEMES };
})();
