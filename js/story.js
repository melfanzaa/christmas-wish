/* "The Last Wish": five small pixel scenes behind the questions, one per chapter.
   Everything is drawn from code on a small canvas (1 drawn pixel = 3 CSS px), about 15 times a second.
   show(i, picks) starts a scene; react(pick) plays what the answer changes. Try them all at dev/story.html. */
(function () {
  const PX = 3;

  // What the narrator says. `after` follows the answer; every answer has to read well in it.
  const low = (o) => o.t.charAt(0).toLowerCase() + o.t.slice(1);
  const CHAPTERS = [
    { title: 'The snow', text: 'Christmas Eve. One last wish is waiting out there. But my bag is so heavy…', after: (p) => `I put it down in the snow. Goodbye, ${low(p)}.` },
    { title: 'The window', text: 'Much lighter now. Look, a house! And one warm window.', after: (p, say) => `The lights come on. This Christmas, I will ${say(p)}.` },
    { title: 'The door', text: 'The door opens, and the light falls on the snow.', after: (p, say) => `I walk on ${say(p)}.` },
    { title: 'The road', text: 'Past the trees, a long road starts. The sign says 2027.', after: (p, say) => `The road lights up. In 2027, I will ${say(p)}.` },
    { title: 'The star', text: 'At the top of the hill, one star starts to fall…', after: (p, say) => `I catch it! And I feel ${say(p)}.` },
  ];

  /* ---------- little pictures ---------- */

  const BODY = { W: '#F6F1E4', S: '#EDBB94', K: '#1E1A17', D: '#2A2A3C', R: '#D8392F', M: '#F0B040', B: '#3F74B5' };
  const WALK = [[
    '...WW......', '..RRRRR....', '.RRRRRRR...', '.WWWWWWWW..', '..SSSSSS...', '..SSSKSK...', '..SSSSSS...', '..MMMMMM...',
    '.MMBBBBB...', '.MBBBBBBB..', '..BBBBBBB..', '..BBBBBSB..', '..BBBBBBB..', '..DDDDDD...', '..DD..DD...', '..DD...DD..', '..KKK..KKK.',
  ], [
    '...WW......', '..RRRRR....', '.RRRRRRR...', '.WWWWWWWW..', '..SSSSSS...', '..SSSKSK...', '..SSSSSS...', '..MMMMMM...',
    '.MMBBBBB...', '..MBBBBBB..', '..BBBBBBB..', '..BBBBSBB..', '..BBBBBBB..', '..DDDDDD...', '...DDDD....', '...DDDD....', '...KKKKK...',
  ]];
  const DOG = [[
    '.........KK.', 'T.......NNNN', 'T.......NKNN', '.TNNNNNNNNNK', '..NNNNNNRR..', '..NNNNNNNN..', '..N.N..N.N..', '..N.N..N.N..',
  ], [
    '.........KK.', '........NNNN', 'TT......NKNN', '.TNNNNNNNNNK', '..NNNNNNRR..', '..NNNNNNNN..', '...NN..NN...', '...NN..NN...',
  ]];
  // Hat, coat, scarf. skin. tall = extra rows of coat.
  const P = {
    friendA: { R: '#2F9E6A', B: '#E07A3A', M: '#F6EBCF', S: '#B97B54' },
    friendB: { R: '#F39AB0', B: '#6A58B0', M: '#E9A93A', S: '#F2CDA8' },
    friendC: { R: '#4FB3D9', B: '#C8322B', M: '#F6EBCF', S: '#8A5A3C' },
    friendD: { R: '#E9A93A', B: '#2E8A5C', M: '#D8392F', S: '#EDBB94' },
    mom: { R: '#8E4FA8', B: '#B5476B', M: '#F6EBCF', S: '#EDBB94', tall: 3 },
    dad: { R: '#2E5A4A', B: '#5A4636', M: '#D8392F', S: '#EDBB94', tall: 4 },
    kid: { R: '#E9A93A', B: '#4FB3D9', M: '#D8392F', S: '#EDBB94', tall: -2 },
    missed: { R: '#F6EBCF', B: '#D8392F', M: '#8FD0B4', S: '#EDBB94', tall: 2 },
  };
  const PARTY = {
    'New friends': ['friendA', 'friendB'], 'Everyone I know': ['friendC', 'mom', 'friendA', 'friendB'],
    'My family': ['mom', 'dad', 'kid'], 'My favorite people': ['friendD', 'friendB'],
    'Someone I miss': ['missed'], 'Old friends': ['friendC', 'friendD'], 'Just me': [], 'My pet': ['dog'],
  };

  // What gets left in the snow: 9 x 9 pictures. k dark, w white, r red, m gold, b blue, g grey, p pink, n brown, t teal
  const ICON = { k: '#1E1A17', w: '#F6F1E4', r: '#D8392F', m: '#F0B040', b: '#4F8FD0', g: '#8D97A5', p: '#F39AB0', n: '#8A5733', t: '#3FA58C' };
  const ITEMS = {
    'Playing it safe': ['..ggggg..', '..g...g..', '..g...g..', '.mmmmmmm.', '.mmmkmmm.', '.mmkkkmm.', '.mmmkmmm.', '.mmmkmmm.', '.mmmmmmm.'],
    'Waiting for “someday”': ['nnnnnnnnn', '.wmmmmmw.', '..wmmmw..', '...wmw...', '....m....', '...wmw...', '..w.m.w..', '.wmmmmmw.', 'nnnnnnnnn'],
    'Fear of looking silly': ['.ppppppp.', 'ppppppppp', 'pkkpppkkp', 'ppppppppp', 'pppprpppp', 'pkpppppkp', 'ppkkkkkpp', '.ppppppp.', '...ppp...'],
    'Being too busy': ['.r.....r.', '..kkkkk..', '.kwwkwwk.', 'kwwwkwwwk', 'kwwwkkkwk', 'kwwwwwwwk', '.kwwwwwk.', '..kkkkk..', '.k.....k.'],
    'Late-night scrolling': ['..kkkkk..', '..kbbbk..', '..kbwbk..', '..kbbbk..', '..kbwwk..', '..kbbbk..', '..kbwbk..', '..kbbbk..', '..kkgkk..'],
    'Rushing everything': ['.........', '..rr.....', '..rrr....', '..rrrw...', '..rrrrw..', '.rrrrrrr.', '.rrrrrrrr', 'wwwwwwwww', '.kkkkkkk.'],
    'Old grudges': ['.........', '...gggg..', '..ggwggg.', '.ggwgggg.', '.gggggkgg', 'ggggggkgg', 'gggkggggg', 'ggggggggg', '.ggggggg.'],
    'Forgetting to reply': ['.......rr', '.......rr', 'wwwwwwwww', 'wkwwwwwkw', 'wwkwwwkww', 'wwwkwkwww', 'wwwwkwwww', 'wwwwwwwww', 'wwwwwwwww'],
    'Bottling things up': ['...nnn...', '...ttt...', '...t.t...', '..tt.tt..', '.tt...tt.', '.tbbbbbt.', '.tbwbbbt.', '.tbbbbbt.', '.ttttttt.'],
    'Overthinking': ['..wwww...', '.wwwwwww.', 'wwkwkwkww', 'wwwwwwwww', '.wwwwwww.', '...www...', '.........', '..ww.....', '.w.......'],
    'Pleasing everyone': ['rr..r..rr', 'rrrrrrrrr', '..rrrrr..', 'mmmrrrmmm', 'mmmrrrmmm', 'mmmrrrmmm', 'mmmrrrmmm', 'mmmrrrmmm', 'mmmrrrmmm'],
    'Other people’s drama': ['.......r.', '.....rrr.', '...rrrrrw', 'ggrrrrrrw', 'ggrrrrrrw', '...rrrrrw', '..g..rrr.', '..gg...r.', '.........'],
  };
  const DIGIT = { 2: ['111', '001', '111', '100', '111'], 0: ['111', '101', '101', '101', '111'], 7: ['111', '001', '010', '010', '010'] };
  const STAR_COLORS = { A: ['#FF8A4C', '#FFC24D'], B: ['#5FD9A0', '#C9F5DC'], C: ['#FF8FB0', '#FFD3E0'], D: ['#A98CFF', '#DDD0FF'] };
  const BULBS = ['#FF5A4E', '#FFC24D', '#FF9DBB', '#7FD4FF', '#7BE09A'];

  /* ---------- drawing ---------- */

  let canvas, g, W = 110, H = 180, G = 120, floorCss = 190;
  let now = { i: 0, picks: [], t0: 0, r0: null, pick: null }, running = false, last = 0;
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const go = (r, from, ms) => clamp((r - from) / ms);
  const out = (k) => 1 - (1 - k) ** 3;
  const rnd = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  const box = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };

  function draw(rows, colors, x, y, flip = false) {
    x = Math.round(x); y = Math.round(y);
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const c = colors[row[i]];
        if (c) { g.fillStyle = c; g.fillRect(x + (flip ? row.length - 1 - i : i), y + j, 1, 1); }
      }
    });
  }

  // Sky in flat steps, with a row of checkers where two steps meet.
  function sky(colors, bottom) {
    const h = bottom / colors.length;
    colors.forEach((c, i) => {
      box(0, i * h, W, h + 1, c);
      if (i) { g.fillStyle = c; const y = Math.round(i * h); for (let x = 0; x < W; x += 2) { g.fillRect(x, y - 1, 1, 1); g.fillRect(x + 1, y - 3, 1, 1); } }
    });
  }

  function stars(n, bottom, t) {
    for (let i = 0; i < n; i++) {
      const on = Math.sin(t / 700 + i * 2.4) > -0.7;
      box(rnd(i) * W, rnd(i + 90) * bottom, 1, 1, on ? (i % 5 ? '#A9BEDC' : '#FFF6DF') : '#4C6288');
    }
  }

  const hill = (base, amp, wide, shift, color) => {
    g.fillStyle = color;
    for (let x = 0; x < W; x++) { const y = Math.round(base - amp * (0.5 + 0.5 * Math.sin((x + shift) / wide))); g.fillRect(x, y, 1, H - y); }
  };

  function pine(x, y, size, color, snow, lit = 0, t = 0) {
    for (let k = 0; k < size; k++) {
      const w = 1 + (k % 5) + Math.floor(k / 5) * 2;
      box(x - w, y - size + k, w * 2 + 1, 1, color);
      if (snow && k % 5 === 4) { box(x - w, y - size + k, 2, 1, snow); box(x + w - 1, y - size + k, 2, 1, snow); }
      if (lit && k % 3 === 2) box(x - w + 1 + Math.floor(rnd(k + x) * w * 2), y - size + k, 1, 1, BULBS[(k + Math.floor(t / 400)) % 5]);
    }
    box(x - 1, y, 3, 2, '#3A2618');
  }

  function ground(color = '#DCE8F4', shade = '#B7C9DF') {
    box(0, G, W, H - G, color);
    box(0, G, W, 1, '#FFFFFF');
    for (let i = 0; i < 26; i++) box(rnd(i + 5) * W, G + 4 + rnd(i + 40) * (H - G - 4), 3 + rnd(i) * 5, 1, shade);
  }

  function snowfall(n, t, wind, speed) {
    for (let i = 0; i < n; i++) {
      const v = 0.6 + rnd(i) * 0.8;
      const y = (rnd(i + 20) * H + t * speed * v) % H;
      const x = (((rnd(i + 60) * W - t * wind * v + Math.sin(t / 600 + i) * 3) % W) + W) % W;
      box(x, y, i % 6 ? 1 : 2, i % 6 ? 1 : 2, '#FFFFFF');
    }
  }

  // A person or the dog, feet at y. walking: which frame; hop: pixels off the ground.
  function person(who, x, y, t, walking, { flip = false, hop = 0, bag = 0 } = {}) {
    const f = walking ? Math.floor(t / 170) % 2 : 0;
    if (who === 'dog') { draw(DOG[walking ? f : 0], { N: '#C98A4B', T: '#C98A4B', K: '#3A2618', R: '#D8392F' }, x, y - 8 - hop, flip); return; }
    const look = P[who] || {}, rows = WALK[f].slice(), tall = look.tall || 0;
    for (let k = 0; k < tall; k++) rows.splice(11, 0, rows[10]);
    if (tall < 0) rows.splice(10, -tall);
    const top = y - rows.length - hop - (walking && f ? 1 : 0);
    if (bag) {                                      // the heavy bag, then a small one
      const s = bag === 2 ? 12 : 6, bx = flip ? x + 7 : x + 3 - s + 1, by = top + (bag === 2 ? 5 : 8);
      box(bx, by + 1, s, s, '#7A4E2E'); box(bx + 1, by, s - 2, s + 2, '#8F5E38'); box(bx + 1, by + Math.round(s / 2), s - 2, 1, '#5C3920'); box(bx + Math.round(s / 2) - 1, by + Math.round(s / 2), 2, 2, '#F0B040');
    }
    draw(rows, { ...BODY, ...look }, x, top, flip);
  }

  function lamp(x, y, on, t) {
    if (on) { g.globalAlpha = 0.16; box(x - 8, y - 29, 18, 16, '#FFD274'); box(x - 5, y - 32, 12, 22, '#FFD274'); box(x - 10, y, 22, 3, '#FFD274'); g.globalAlpha = 1; }
    box(x, y - 19, 2, 19, '#2A3340'); box(x - 1, y - 1, 4, 1, '#2A3340');
    box(x - 2, y - 25, 6, 6, '#2A3340'); box(x - 1, y - 24, 4, 4, on ? '#FFE08A' : '#4A5666'); box(x - 2, y - 26, 6, 1, '#FFFFFF');
  }

  function mailbox(x, y) {
    box(x + 4, y - 9, 2, 9, '#7A4E2E'); box(x, y - 15, 11, 6, '#D8392F'); box(x + 1, y - 16, 9, 1, '#FFFFFF'); box(x + 8, y - 14, 3, 4, '#8E1F1A'); box(x + 2, y - 19, 1, 4, '#F0B040'); box(x + 2, y - 19, 3, 2, '#F0B040');
  }

  function lightString(x, y, w, t, on) {
    for (let k = 0; k * 4 < w; k++) box(x + k * 4, y + (k % 2), 1, 1, on ? BULBS[(k + Math.floor(t / 350)) % 5] : '#3A4658');
  }

  // Window glass 20 x 15: what this Christmas will look like.
  function windowView(x, y, type, k, t) {
    box(x - 1, y - 1, 22, 17, '#F6EBCF');
    box(x, y, 20, 15, Math.floor(t / 900) % 5 ? '#FFCB62' : '#FFC04F');
    if (k > 0.4) {
      if (type === 'A') {                             // a party
        const c = BULBS[Math.floor(t / 260) % 5]; g.globalAlpha = 0.5; box(x, y, 20, 15, c); g.globalAlpha = 1;
        const up = Math.floor(t / 200) % 2;
        [[4, 0], [10, 1], [15, 0]].forEach(([px, o], n) => { const yy = y + 6 - ((up + o) % 2) * 2; box(x + px - 1, yy, 3, 3, '#3A2030'); box(x + px - 2, yy + 3, 5, 15 - (yy + 3 - y), '#3A2030'); box(x + px + (n % 2 ? -3 : 3), yy + 1, 1, 3, '#3A2030'); });
      } else if (type === 'B') {                      // a film, a blanket
        box(x, y, 20, 15, '#4A3A52'); const c = ['#8FD0FF', '#B9E2FF', '#7FB8F0'][Math.floor(t / 300) % 3];
        g.globalAlpha = 0.35; box(x + 6, y + 1, 14, 13, c); g.globalAlpha = 1; box(x + 13, y + 3, 6, 5, c); box(x + 12, y + 9, 8, 6, '#2A2030');
        box(x + 1, y + 8, 9, 7, '#D8392F'); box(x + 3, y + 5, 4, 3, '#EDBB94'); box(x + 3, y + 4, 4, 1, '#6B4226');
      } else if (type === 'C') {                      // the tree and a long table
        for (let r = 0; r < 9; r++) box(x + 5 - r * 0.5, y + 2 + r, 1 + r, 1, '#1F7A4C');
        for (let r = 0; r < 4; r++) box(x + 4 + (r % 3), y + 4 + r * 2, 1, 1, BULBS[(r + Math.floor(t / 400)) % 5]);
        box(x + 5, y + 1, 1, 1, '#FFFFFF'); box(x + 10, y + 10, 10, 1, '#F6F1E4'); box(x + 11, y + 11, 1, 4, '#7A4E2E'); box(x + 18, y + 11, 1, 4, '#7A4E2E'); box(x + 13, y + 7, 4, 3, '#C9803A'); box(x + 12, y + 9, 6, 1, '#8E5A2A');
      } else {                                        // one candle
        box(x, y, 20, 15, '#6A4630'); g.globalAlpha = 0.5; box(x + 5, y + 1, 10, 12, '#FFB84D'); g.globalAlpha = 1;
        box(x + 9, y + 7, 3, 8, '#F6F1E4'); box(x + 10, y + 3 + (Math.floor(t / 240) % 2), 1, 3, '#FFE9A8'); box(x + 9, y + 5, 3, 1, '#FF9A3C');
      }
    }
    box(x + 9, y, 1, 15, '#F6EBCF'); box(x, y + 7, 20, 1, '#F6EBCF');
    box(x - 2, y + 15, 24, 2, '#FFFFFF');
  }

  function house(x, y, t, lit, win) {                 // 56 wide, stands on y
    if (win.glow) { g.globalAlpha = 0.18; box(x - 2, y + 1, 34, 5, '#FFC04F'); box(x + 2, y + 6, 24, 4, '#FFC04F'); g.globalAlpha = 1; }
    const puffs = 4;
    for (let k = 0; k < puffs; k++) { const u = ((t / 2600 + k / puffs) % 1); g.globalAlpha = 0.5 * (1 - u); box(x + 43 + u * 9, y - 62 - u * 22, 3 + u * 5, 3 + u * 4, '#DCE8F4'); } g.globalAlpha = 1;
    box(x + 42, y - 58, 7, 18, '#8E3B30'); box(x + 41, y - 60, 9, 3, '#FFFFFF');
    box(x, y - 34, 56, 34, '#7A3A2C'); for (let k = 0; k < 8; k++) box(x, y - 32 + k * 4, 56, 1, '#67301F');
    for (let k = 0; k < 18; k++) { box(x - 5 + k * 1.6, y - 34 - k, 66 - k * 3.2, 1, k % 6 === 5 ? '#C9D8EA' : '#FFFFFF'); }
    box(x - 5, y - 33, 66, 2, '#B7C9DF');
    lightString(x - 4, y - 31, 64, t, lit);
    windowView(x + 6, y - 24, win.type, win.k, t);
    box(x + 35, y - 25, 15, 25, '#F6EBCF'); box(x + 37, y - 23, 11, 23, '#14573A'); box(x + 45, y - 12, 1, 2, '#F0B040');
    box(x + 41, y - 19, 3, 3, '#D8392F'); box(x + 40, y - 18, 5, 1, '#2B8F5B');
  }

  /* ---------- the five scenes: t = ms since it opened, r = ms since the answer (-1 before) ---------- */

  const SCENES = [
    // 1. The snow: walking with a heavy bag. The answer falls out of it and stays behind.
    (t, r, pick) => {
      const walk = r < 0, d = walk ? t : now.r0 - now.t0;
      sky(['#0B1626', '#10203A', '#17304F', '#21425F'], G);
      hill(G - 8, 16, 21, d / 90, '#2B4D6C'); hill(G - 2, 10, 13, d / 55 + 30, '#3A6080');
      for (let k = 0; k < 7; k++) { const x = ((((k * 31 - d / 34) % (W + 50)) + W + 50) % (W + 50)) - 20; pine(x, G + 1, 18 + (k * 7) % 14, '#1D3B45', '#DCE8F4'); }
      ground();
      const home = W * 0.46, x = home + (r > 1500 ? (r - 1500) / 42 : 0);
      for (let k = 1; k < 9; k++) { const fx = home + 2 - k * 8 - (walk ? ((t / 34) % 8) : 0); box(fx, G + 2 + (k % 2) * 2, 3, 1, '#9FB5CF'); }
      if (r >= 0) {
        const k = go(r, 150, 650), sink = out(go(r, 800, 1600)) * 2, ix = home - 4 - k * 20, iy = G - 10 - Math.sin(k * Math.PI) * 26 + k * 2;
        draw(ITEMS[pick.t] || ITEMS.Overthinking, ICON, ix, iy + sink);
        if (k === 1) { box(ix - 2, G + 2, 13, 2, '#DCE8F4'); box(ix - 1, G + 1, 11, 1, '#FFFFFF'); }
      }
      const tired = walk && Math.floor(t / 340) % 4 === 3;
      person('me', x, G + 3 + (tired ? 1 : 0), t, walk || r > 1500, { bag: r > 250 ? 1 : 2, hop: r > 850 && r < 1300 ? Math.sin(go(r, 850, 450) * Math.PI) * 6 : 0 });
      snowfall(walk ? 70 : 46, t, 0.035, 0.032);
    },

    // 2. The window: the answer is what happens behind the glass.
    (t, r, pick) => {
      sky(['#0B1430', '#121F45', '#1C2F5C', '#2A4373'], G); stars(26, G * 0.6, t);
      hill(G - 4, 14, 24, 10, '#24406A');
      [[6, 26], [17, 18], [W - 4, 30]].forEach(([x, s]) => pine(x, G + 1, s, '#183244', '#DCE8F4', r > 500, t));
      ground();
      const hx = W - 68;
      house(hx, G + 1, t, r > 300, { type: pick?.type, k: go(r, 0, 900), glow: true });
      if (r > 400 && pick.type === 'A') for (let k = 0; k < 4; k++) { const u = ((r / 1900 + k / 4) % 1); const x = hx + 4 - u * 16 + Math.sin(u * 8 + k) * 3, y = G - 20 - u * 34; box(x, y, 2, 2, BULBS[k]); box(x + 1, y - 4, 1, 5, BULBS[k]); box(x + 2, y - 4, 2, 1, BULBS[k]); }
      const x = -14 + out(go(t, 0, 1700)) * Math.max(14, hx - 4);
      person('me', x, G + 5, t, t < 1500, { bag: 1, hop: r > 500 && r < 900 ? Math.sin(go(r, 500, 400) * Math.PI) * 5 : 0 });
      snowfall(26, t, 0.006, 0.014);
    },

    // 3. The door: who comes out. The tree, the cabin, the mailbox and the lantern of the globes are all here.
    (t, r, pick) => {
      sky(['#0F1A3A', '#182650', '#24386A', '#345083'], G); stars(22, G * 0.5, t);
      box(W - 40, 0, 40, G + 1, '#7A3A2C'); for (let y = 3; y < G; y += 5) box(W - 40, y, 40, 1, '#67301F');
      box(W - 43, 0, 3, G + 1, '#5C2A1C');
      ground();
      const open = out(go(t, 500, 900)), dx = W - 34, dh = 38;
      g.globalAlpha = 0.3 * open; for (let k = 0; k < 12; k++) box(dx - k * 3, G + 1 + k, 24 + k * 2, 1, '#FFC04F'); g.globalAlpha = 1;
      box(dx - 2, G - dh - 2, 26, dh + 3, '#F6EBCF'); box(dx, G - dh, 22, dh + 1, '#FFCB62'); box(dx, G - dh, 22, 8, '#FFDD8C');
      const leaf = 22 - open * 18; box(dx + 22 - leaf, G - dh, leaf, dh + 1, '#14573A'); if (leaf > 10) { box(dx + 14, G - 28, 5, 5, '#D8392F'); box(dx + 2 + 22 - leaf, G - 17, 1, 2, '#F0B040'); }
      box(dx - 4, G - dh - 5, 30, 3, '#FFFFFF'); lightString(dx - 3, G - dh - 1, 28, t, true);
      pine(11, G + 1, 40, '#1F7A4C', '#FFFFFF', 1, t); box(10, G - 42, 3, 3, '#FFD35C');
      lamp(W - 52, G + 2, r > 0 || open > 0.6, t);
      mailbox(22, G + 2);
      const me = W * 0.36;
      const party = r >= 0 ? PARTY[pick.t] || [] : [];
      const slots = [15, -13, 26, -23];
      party.forEach((who, k) => {
        const u = out(go(r, 200 + k * 260, 1200)), from = dx + 5, to = me + slots[k];
        if (r < 200 + k * 260) return;
        const there = u > 0.97;
        person(who, from + (to - from) * u, G + 5 + (k % 2), t + k * 90, !there, { flip: k % 2 === 0, hop: there && r < 3600 ? Math.abs(Math.sin(r / 190 + k)) * 3 : 0 });
      });
      person('me', me, G + 5, t, t < 500, { bag: 1, hop: r > 700 && r < 1100 ? Math.sin(go(r, 700, 400) * Math.PI) * 5 : 0 });
      if (r >= 0 && !party.length) {                   // just me: a warm cup, and quiet
        const u = go(r, 300, 500); if (u === 1) { box(me + 9, G - 6, 4, 3, '#F6EBCF'); box(me + 13, G - 5, 1, 1, '#F6EBCF'); for (let k = 0; k < 3; k++) { const s = (r / 1400 + k / 3) % 1; g.globalAlpha = 1 - s; box(me + 10 + Math.round(Math.sin(s * 7 + k)), G - 8 - s * 9, 1, 2, '#FFFFFF'); } g.globalAlpha = 1; }
      }
      snowfall(r < 0 || pick.type !== 'D' ? 18 : 10, t, 0.004, 0.01);
    },

    // 4. The road: the lamps light up, and something to look forward to appears at the end.
    (t, r, pick) => {
      sky(['#141C46', '#22306A', '#3A4A8A', '#5F6AA6', '#8C84B4'], G - 6); stars(22, G * 0.5, t);
      const k = out(go(r, 900, 900)), fx = W - 24, base = G - 12;
      if (r >= 0) {
        const up = (1 - k) * 34, type = pick.type;
        if (type === 'A') {                             // a mountain with a flag
          for (let j = 0; j < 40; j++) box(fx - j * 0.75, base - 40 + j + up, 1 + j * 1.5, 1, j < 11 + (j % 3) ? '#FFFFFF' : '#4A5A92');
          box(fx, base - 50 + up, 1, 11, '#F6EBCF'); box(fx + 1, base - 50 + up, 6 + Math.floor(t / 300) % 2, 4, '#D8392F');
        } else if (type === 'B') {                      // a big calm moon
          for (let y = -13; y <= 13; y++) { const w = Math.floor(Math.sqrt(176 - y * y)); box(fx - 4 - w, base - 46 + y + up, w * 2, 1, '#FFF1C4'); }
          box(fx - 11, base - 51 + up, 4, 3, '#E9D69C'); box(fx, base - 42 + up, 5, 4, '#E9D69C');
        } else if (type === 'C') {                      // a town with the lights on
          [[-24, 18], [-14, 27], [-3, 20], [8, 31], [18, 22]].forEach(([x, h], n) => { box(fx + x, base - h + up, 9, h + 6, '#35427C'); for (let a = 0; a < 6; a++) box(fx + x + 4 - a, base - h - 5 + a + up, 1 + a * 2, 1, '#FFFFFF'); for (let w = 0; w < 3; w++) if ((w + n + Math.floor(t / 1600)) % 4) box(fx + x + 2 + (w % 2) * 3, base - h + 4 + w * 5 + up, 2, 3, '#FFD274'); });
        } else {                                        // an open sky with birds
          for (let j = 0; j < 4; j++) box(0, base - 12 - j * 7 + up, W, 3, ['#C99AC0', '#A98FC4', '#8A86C0', '#6E7AB8'][j]);
          for (let n = 0; n < 5; n++) { const f = Math.floor(t / 240 + n) % 2, bx = ((r / 46 + n * 13) % (W + 20)) - 10, by = base - 50 + (n * 11) % 21; box(bx, by - f, 2, 1, '#FFFFFF'); box(bx + 2, by, 1, 1, '#FFFFFF'); box(bx + 3, by - f, 2, 1, '#FFFFFF'); }
        }
      }
      hill(G - 5, 12, 26, 40, '#3C4C86'); hill(G, 6, 17, 4, '#6A7BB0');
      ground('#D5E0F2', '#AFC0DE');
      for (let y = 0; y < H - G; y++) { const w = 10 + y * 0.75; box(W * 0.66 - y * 0.55 - w / 2, G + 1 + y, w, 1, y % 6 < 3 ? '#B9C8E2' : '#C4D1E8'); }
      [[W - 8, 0], [W * 0.72, 1], [W * 0.5, 2]].reverse().forEach(([x, n], j) => lamp(x, G + 2 + (j === 0 ? 2 : 0), r > 200 + j * 300, t));
      box(9, G - 8, 2, 13, '#7A4E2E'); box(1, G - 21, 25, 13, '#7A4E2E'); box(2, G - 20, 23, 11, '#A56B40'); box(1, G - 22, 25, 2, '#FFFFFF');
      [2, 0, 2, 7].forEach((n, i) => draw(DIGIT[n], { 1: '#FFF6DF' }, 5 + i * 4.6, G - 17));
      const party = PARTY[now.picks[2]?.t] || [], x0 = -22 + out(go(t, 0, 2000)) * (W * 0.3 + 20) + (r > 1100 ? (r - 1100) / 60 : 0), moving = t < 1800 || r > 1100;
      party.slice().reverse().forEach((who, j) => person(who, x0 - 11 * (party.length - j), G + 8 + (j % 2) * 2, t + j * 110, moving));
      person('me', x0, G + 9, t, moving, { bag: 1 });
      snowfall(12, t, 0.004, 0.008);
    },

    // 5. The star: it falls into the player's hands and fills the sky with the color of the feeling.
    (t, r, pick) => {
      const c = STAR_COLORS[pick?.type] || ['#FFD35C', '#FFF1C4'], hit = r < 0 ? 0 : go(r, 900, 500);
      sky(['#070C24', '#0D1538', '#16224E', '#22346A'], G); stars(60, G, t);
      const hx = W * 0.5, top = G - 14;
      if (hit > 0) for (let k = 0; k < 14; k++) { // ribbons of light
        const a = out(hit) * (0.1 + 0.07 * Math.sin(t / 500 + k)); g.globalAlpha = Math.max(0, a * 2.2);
        const x = (k / 14) * W, y = G * 0.3 + Math.sin(k * 0.8 + t / 1500) * 10; box(x, y - 26, W / 14 + 1, 56, c[k % 2]); g.globalAlpha = Math.max(0, a * 3); box(x, y + 18, W / 14 + 1, 10, c[0]);
      } g.globalAlpha = 1;
      [[8, 22], [20, 15], [W - 9, 24], [W - 22, 14]].forEach(([x, s]) => pine(x, G + 3, s, '#14293E', '#DCE8F4', hit > 0.5, t));
      ground();
      g.fillStyle = '#DCE8F4'; for (let x = 0; x < W; x++) { const y = Math.round(G + 1 - 15 * Math.cos(clamp((x - hx) / (W * 0.42), -1, 1) * Math.PI / 2) ** 2); g.fillRect(x, y, 1, G - y + 2); box(x, y, 1, 1, '#FFFFFF'); g.fillStyle = '#DCE8F4'; }
      const party = PARTY[now.picks[2]?.t] || [], slots = [14, -14, 25, -25];
      const joy = r > 1400 ? Math.abs(Math.sin(r / 180)) * 4 : 0;
      party.forEach((who, k) => person(who, hx - 5 + slots[k], top + 5 + Math.floor(Math.abs(slots[k]) / 7), t, false, { flip: slots[k] > 0, hop: r > 1400 ? Math.abs(Math.sin(r / 180 + k + 1)) * 4 : 0 }));
      person('me', hx - 5, top + 3, t, false, { hop: joy });
      // The star: hangs and drifts, then drops, then floats above the player.
      const y0 = 30 + Math.sin(t / 900) * 2 + Math.min(10, t / 500), y1 = top - 30;
      const u = r < 0 ? 0 : go(r, 0, 900) ** 2, x = hx + (W * 0.3) * (1 - u), y = y0 + (y1 - y0) * u - joy * 0.4;
      if (u < 1) for (let k = 1; k < 12; k++) { g.globalAlpha = 0.5 * (1 - k / 12); box(x + k * 2, y - k * 2.4, 2, 2, c[1]); } g.globalAlpha = 1;
      if (hit > 0 && hit < 1) { const R = hit * W * 0.7; for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; box(x + Math.cos(a) * R, y + Math.sin(a) * R, 2, 2, c[k % 2]); } }
      const big = hit > 0 ? 1 + Math.floor(t / 300) % 2 : Math.floor(t / 400) % 2;
      box(x - 1, y - 4 - big, 3, 9 + big * 2, c[0]); box(x - 4 - big, y - 1, 9 + big * 2, 3, c[0]); box(x - 2, y - 2, 5, 5, c[1]); box(x, y - 2, 1, 5, '#FFFFFF'); box(x - 2, y, 5, 1, '#FFFFFF');
      if (hit === 1) for (let k = 0; k < 12; k++) { const s = (r / 2200 + k / 12) % 1, a = k * 2.4; g.globalAlpha = 1 - s; box(x + Math.cos(a) * (6 + s * 26), y + Math.sin(a) * (6 + s * 18) + s * 10, 1, 1, c[k % 2]); } g.globalAlpha = 1;
    },
  ];

  function paint(ms) {
    if (!W || !H) return;
    const t = still.matches ? 6000 : Math.max(0, ms - now.t0), r = now.r0 === null ? -1 : still.matches ? 6000 : Math.max(0, ms - now.r0);
    G = Math.round(H - floorCss / PX);
    g.globalAlpha = 1;
    SCENES[now.i](t, r, now.pick);
    if (t < 420) {                                    // opens out of the dark, block by block
      g.fillStyle = '#07140F';
      for (let y = 0; y < H; y += 6) for (let x = 0; x < W; x += 6) if (rnd(x * 3.1 + y * 7.7) > t / 420) g.fillRect(x, y, 6, 6);
    }
  }

  function loop(ms) {
    if (!running) return;
    requestAnimationFrame(loop);
    if (ms - last < 64 || document.hidden) return;
    last = ms;
    if (canvas.offsetParent) paint(ms);
  }

  function size() {
    const b = canvas.parentElement.getBoundingClientRect();
    W = Math.ceil(b.width / PX); H = Math.ceil(b.height / PX);
    if (!W || !H) return;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    canvas.style.width = `${W * PX}px`; canvas.style.height = `${H * PX}px`;
    paint(performance.now());
  }

  function mount(el) {
    canvas = el; g = canvas.getContext('2d');
    new ResizeObserver(size).observe(canvas.parentElement);
  }

  function start() {
    size();
    if (running || still.matches) return;
    running = true; requestAnimationFrame(loop);
  }

  window.XMAS = window.XMAS || {};
  window.XMAS.story = {
    chapters: CHAPTERS, mount,
    // floor: how much of the bottom the words cover, in CSS px. answered: coming back to a chapter.
    show(i, picks, floor) { if (floor) floorCss = floor; now = { i, picks: picks.slice(), t0: performance.now(), r0: null, pick: null }; start(); },
    react(pick) { now.pick = pick; now.picks[now.i] = pick; now.r0 = performance.now(); start(); },
    stop() { running = false; },
    _at(i, picks, t, r, floor) { floorCss = floor; const n = performance.now(); now = { i, picks, t0: n - t, r0: r < 0 ? null : n - r, pick: r < 0 ? null : picks[i] }; size(); },   // dev/story.html
  };
})();
