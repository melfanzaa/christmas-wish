/* Result card renderer. Draws the 1080x1350 trading card onto a canvas.
   The on-screen card and the saved PNG are the same canvas, so they always match. */
(function () {
  const { ROOT, SITE, C, STATS, CHARACTERS } = window.XMAS;
  const W = 1080;
  const H = 1350;
  const TITLE = '"Pixelify Sans"';
  const BODY = '"DM Sans"';

  /* ---------- deterministic variation ---------- */

  // FNV-1a, 32-bit.
  function hash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return h >>> 0;
  }

  // Small seeded PRNG (mulberry32) so one hash can drive several choices.
  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /** Same name + question IDs + answers always gives the same card. */
  function pickVariant({ name, questionIds, answers }) {
    const seed = hash([name.trim().toLowerCase(), questionIds.join(','), answers.join('')].join('|'));
    const r = rng(seed);
    return {
      seed,
      style: Math.floor(r() * 3),
      line: Math.floor(r() * 3),
      greeting: Math.floor(r() * 3),
      golden: r() < 1 / 20,
      number: 1 + Math.floor(r() * 999),
    };
  }

  /* ---------- pixel bits ---------- */

  const ICONS = {
    chaos: [
      '....XXX..',
      '...XXX...',
      '..XXX....',
      '.XXXXXXX.',
      '....XXX..',
      '...XXX...',
      '..XXX....',
      '..XX.....',
      '..X......',
    ],
    cozy: [
      '.X..X....',
      '..X..X...',
      '.X..X....',
      'XXXXXXX..',
      'XXXXXXXXX',
      'XXXXXXX.X',
      'XXXXXXXXX',
      'XXXXXXX..',
      '.XXXXX...',
    ],
    giving: [
      '.XX...XX.',
      'X..X.X..X',
      'XXXXXXXXX',
      'XXXX.XXXX',
      '.........',
      '.XXX.XXX.',
      '.XXX.XXX.',
      '.XXX.XXX.',
      '.XXX.XXX.',
    ],
    grump: [
      '...XXX...',
      '.XXXXXXX.',
      'XXXXXXXXX',
      'XXXXXXXXX',
      '.XXXXXXX.',
      '.........',
      '..X..X..X',
      '.X..X..X.',
      'X..X..X..',
    ],
  };
  const SPARKLE = ['...X...', '...X...', '..XXX..', 'XXXXXXX', '..XXX..', '...X...', '...X...'];
  const SNOW = [
    '....X....',
    '.X..X..X.',
    '..X.X.X..',
    '...XXX...',
    'XXXXXXXXX',
    '...XXX...',
    '..X.X.X..',
    '.X..X..X.',
    '....X....',
  ];

  function pixels(ctx, grid, x, y, size, color) {
    ctx.fillStyle = color;
    for (let r = 0; r < grid.length; r++) {
      for (let c = 0; c < grid[r].length; c++) {
        if (grid[r][c] === 'X') ctx.fillRect(x + c * size, y + r * size, size, size);
      }
    }
  }

  // A circle made of square blocks: semi-pixel halo behind the character.
  function pixelDisc(ctx, cx, cy, r, block, color) {
    ctx.fillStyle = color;
    for (let y = -r; y < r; y += block) {
      for (let x = -r; x < r; x += block) {
        const mx = x + block / 2;
        const my = y + block / 2;
        if (mx * mx + my * my <= r * r) ctx.fillRect(cx + x, cy + y, block, block);
      }
    }
  }

  /* ---------- frame shapes ---------- */

  // Points along a rounded rectangle with outward normals, roughly every `step` px.
  function roundRectSamples(x, y, w, h, r, step) {
    const pts = [];
    const line = (x0, y0, x1, y1, nx, ny) => {
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / step));
      for (let i = 0; i < n; i++) pts.push({ x: x0 + ((x1 - x0) * i) / n, y: y0 + ((y1 - y0) * i) / n, nx, ny });
    };
    const arc = (cx, cy, a0) => {
      const n = Math.max(1, Math.round((Math.PI / 2) * r / step));
      for (let i = 0; i < n; i++) {
        const a = a0 + (Math.PI / 2) * (i / n);
        pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r, nx: Math.cos(a), ny: Math.sin(a) });
      }
    };
    line(x + r, y, x + w - r, y, 0, -1);
    arc(x + w - r, y + r, -Math.PI / 2);
    line(x + w, y + r, x + w, y + h - r, 1, 0);
    arc(x + w - r, y + h - r, 0);
    line(x + w - r, y + h, x + r, y + h, 0, 1);
    arc(x + r, y + h - r, Math.PI / 2);
    line(x, y + h - r, x, y + r, -1, 0);
    arc(x + r, y + r, Math.PI);
    return pts;
  }

  function framePath(ctx, kind, x, y, w, h) {
    ctx.beginPath();
    if (kind === 'ticket') {
      const r = 40; // corner notch
      const m = 24; // side notch
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.arc(x + w, y, r, Math.PI, Math.PI / 2, true);
      ctx.lineTo(x + w, y + h / 2 - m);
      ctx.arc(x + w, y + h / 2, m, -Math.PI / 2, Math.PI / 2, true);
      ctx.lineTo(x + w, y + h - r);
      ctx.arc(x + w, y + h, r, -Math.PI / 2, Math.PI, true);
      ctx.lineTo(x + r, y + h);
      ctx.arc(x, y + h, r, 0, -Math.PI / 2, true);
      ctx.lineTo(x, y + h / 2 + m);
      ctx.arc(x, y + h / 2, m, Math.PI / 2, -Math.PI / 2, true);
      ctx.lineTo(x, y + r);
      ctx.arc(x, y, r, Math.PI / 2, 0, true);
      ctx.closePath();
      return;
    }
    // wavy: smooth sine edge. scallop: stamp-like bumps.
    const amp = kind === 'scallop' ? 12 : 13;
    const pts = roundRectSamples(x + amp, y + amp, w - 2 * amp, h - 2 * amp, 56, 2);
    const waveLen = kind === 'scallop' ? 46 : 92;
    const waves = Math.round((pts.length * 2) / waveLen);
    pts.forEach((p, i) => {
      const t = (i / pts.length) * waves * Math.PI * 2;
      const off = kind === 'scallop' ? amp * (2 * Math.abs(Math.sin(t / 2)) - 1) : amp * Math.sin(t);
      const px = p.x + p.nx * off;
      const py = p.y + p.ny * off;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function starburst(ctx, cx, cy, rOut, rIn, points) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = (Math.PI * i) / points - Math.PI / 2;
      const r = i % 2 ? rIn : rOut;
      ctx.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    ctx.closePath();
  }

  // Fill a path with a hard offset "sticker" shadow and an ink outline.
  function sticker(ctx, makePath, fill, { shadow = 8, stroke = 5, strokeColor = C.ink } = {}) {
    ctx.save();
    ctx.translate(shadow, shadow);
    makePath();
    ctx.fillStyle = C.ink;
    ctx.fill();
    ctx.restore();
    makePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.lineWidth = stroke;
    ctx.strokeStyle = strokeColor;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  /* ---------- text ---------- */

  function fitFont(ctx, text, weight, family, max, maxWidth) {
    let size = max;
    do {
      ctx.font = `${weight} ${size}px ${family}`;
      if (ctx.measureText(text).width <= maxWidth) break;
      size -= 2;
    } while (size > 20);
    return size;
  }

  function wrap(ctx, text, maxWidth) {
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width > maxWidth && line) {
        lines.push(line);
        line = word;
      } else line = test;
    }
    if (line) lines.push(line);
    return lines;
  }

  /* ---------- assets ---------- */

  const imageCache = {};
  function loadImage(path) {
    if (!imageCache[path]) {
      imageCache[path] = new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Could not load ' + path));
        img.src = new URL(path, ROOT).href;
      });
    }
    return imageCache[path];
  }

  function fontsReady() {
    return Promise.all([
      document.fonts.load(`500 100px ${TITLE}`),
      document.fonts.load(`400 40px ${TITLE}`),
      document.fonts.load(`700 36px ${BODY}`),
      document.fonts.load(`800 20px ${BODY}`),
      document.fonts.load(`800 54px ${BODY}`),
    ]).then(() => document.fonts.ready);
  }

  /* ---------- the card ---------- */

  /**
   * @param {HTMLCanvasElement} canvas
   * @param {object} o
   * @param {string} o.type    answer letter of the winning type, e.g. 'A'
   * @param {string} o.name    player name (drawn as plain text)
   * @param {object} o.counts  picks per type, e.g. { A: 3, B: 1, C: 1, D: 1 }
   * @param {object} o.variant result of pickVariant()
   */
  async function drawCard(canvas, o) {
    const ch = CHARACTERS[o.type];
    const v = o.variant;
    const st = ch.styles[v.style];
    const gold = v.golden;
    const [sprite] = await Promise.all([loadImage(ch.sprite), fontsReady()]);

    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.textBaseline = 'alphabetic';
    const r = rng(v.seed ^ 0x9e3779b9);

    /* background: stripes + faint pixel snow */
    if (gold) {
      const g = ctx.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, C.goldLight);
      g.addColorStop(0.45, C.gold);
      g.addColorStop(1, C.goldDeep);
      ctx.fillStyle = g;
    } else ctx.fillStyle = st.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = gold ? 'rgba(255,255,255,0.14)' : st.bgStripe;
    for (let x = 0; x < W; x += 120) ctx.fillRect(x, 0, 60, H);
    ctx.globalAlpha = gold ? 0.35 : 0.18;
    for (let i = 0; i < 14; i++) {
      const edge = i % 2 ? 0 : W - 70;
      pixels(ctx, SNOW, edge + Math.floor(r() * 40) - 10, Math.floor(r() * (H - 60)), 6, gold ? '#fff' : C.cream);
    }
    ctx.globalAlpha = 1;

    /* panel */
    const P = { x: 40, y: 40, w: W - 80, h: 1230 };
    sticker(ctx, () => framePath(ctx, st.frame, P.x, P.y, P.w, P.h), C.cream, {
      shadow: 12,
      stroke: gold ? 12 : 6,
      strokeColor: gold ? C.goldDeep : C.ink,
    });
    if (gold) {
      ctx.save();
      ctx.translate(P.x + P.w / 2, P.y + P.h / 2);
      ctx.scale((P.w - 36) / P.w, (P.h - 36) / P.h);
      ctx.translate(-(P.x + P.w / 2), -(P.y + P.h / 2));
      framePath(ctx, st.frame, P.x, P.y, P.w, P.h);
      ctx.restore();
      ctx.lineWidth = 4;
      ctx.strokeStyle = C.gold;
      ctx.stroke();
    }

    const L = 100; // content left
    const R = W - 100; // content right
    const CW = R - L;

    /* header: kicker, number, title with pixel drop shadow */
    ctx.font = `500 34px ${TITLE}`;
    ctx.fillStyle = C.redText;
    ctx.textAlign = 'left';
    ctx.fillText('THE', L, 132);
    ctx.textAlign = 'right';
    ctx.fillStyle = C.ink;
    ctx.font = `800 28px ${BODY}`;
    ctx.fillText((gold ? '★ ' : '') + 'NO.' + String(v.number).padStart(3, '0'), R, 132);

    const title = ch.short.toUpperCase();
    ctx.textAlign = 'left';
    fitFont(ctx, title, 500, TITLE, 124, CW - 8);
    ctx.fillStyle = gold ? C.gold : st.titleShadow;
    ctx.fillText(title, L + 6, 226 + 6);
    ctx.fillStyle = C.ink;
    ctx.fillText(title, L, 226);

    /* art window */
    const A = { x: L, y: 258, w: CW, h: 600 };
    sticker(ctx, () => roundRect(ctx, A.x, A.y, A.w, A.h, 28), st.window, {
      shadow: 0,
      stroke: 6,
      strokeColor: gold ? C.goldDeep : C.ink,
    });
    ctx.save();
    roundRect(ctx, A.x + 3, A.y + 3, A.w - 6, A.h - 6, 25);
    ctx.clip();
    // sparkles
    const spots = [[0.07, 0.12], [0.88, 0.1], [0.1, 0.56], [0.9, 0.52], [0.2, 0.3], [0.8, 0.34], [0.05, 0.86], [0.93, 0.8]];
    spots.forEach(([fx, fy], i) => {
      const size = i < 2 ? 7 : 5;
      pixels(ctx, i % 3 === 2 ? SNOW : SPARKLE, A.x + fx * A.w - 20, A.y + fy * A.h, size, gold && i % 2 ? '#fff' : st.sparkle);
    });
    // character: whole-pixel scale, bottom-aligned (half body is cut by the window)
    const cols = 36;
    const block = Math.floor((A.h - 30) / cols);
    const sw = block * cols;
    const sh = (sprite.naturalHeight / sprite.naturalWidth) * sw;
    const sx = Math.round(A.x + (A.w - sw) / 2 + 10);
    const sy = Math.round(A.y + A.h - sh + 4);
    // halo behind the head (sprites keep the head around 45% across, 45% down)
    ctx.globalAlpha = 0.2;
    pixelDisc(ctx, sx + sw * 0.45, sy + sh * 0.42, 264, 24, C.cream);
    ctx.globalAlpha = 1;
    ctx.drawImage(sprite, sx, sy, sw, sh);
    ctx.restore();
    // re-stroke the window edge over the sprite
    roundRect(ctx, A.x, A.y, A.w, A.h, 28);
    ctx.lineWidth = 6;
    ctx.strokeStyle = gold ? C.goldDeep : C.ink;
    ctx.stroke();

    /* player name sticker, slightly tilted */
    const name = (o.name || '').trim().slice(0, 12) || 'Player';
    ctx.font = `500 46px ${TITLE}`;
    const nameW = Math.max(ctx.measureText(name).width, 120) + 56;
    ctx.save();
    ctx.translate(A.x + 22, A.y - 4);
    ctx.rotate((-4 * Math.PI) / 180);
    sticker(ctx, () => roundRect(ctx, 0, 0, nameW, 96, 16), C.cream, { shadow: 6, stroke: 5 });
    ctx.fillStyle = C.redText;
    ctx.font = `800 18px ${BODY}`;
    ctx.textAlign = 'left';
    ctx.letterSpacing = '0.9px';
    ctx.fillText('PLAYER', 28, 32);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = C.ink;
    ctx.font = `500 46px ${TITLE}`;
    ctx.fillText(name, 28, 78);
    ctx.restore();

    /* golden starburst */
    if (gold) {
      ctx.save();
      // inside the art window's top-right corner, clear of the title above
      ctx.translate(A.x + A.w - 92, A.y + 104);
      ctx.rotate((10 * Math.PI) / 180);
      sticker(ctx, () => starburst(ctx, 0, 0, 84, 66, 14), C.goldLight, { shadow: 6, stroke: 5 });
      ctx.fillStyle = C.ink;
      ctx.textAlign = 'center';
      ctx.font = `800 16px ${BODY}`;
      ctx.letterSpacing = '0.8px';
      ctx.fillText('SUPER RARE', 0, -10);
      ctx.letterSpacing = '0px';
      ctx.font = `500 34px ${TITLE}`;
      ctx.fillText('GOLDEN', 0, 24);
      ctx.restore();
    }

    /* stats */
    const counts = o.counts || {};
    const values = STATS.map((s) => 40 + 10 * (counts[s.type] || 0));
    const top = Math.max(...values);
    const gap = 22;
    const bw = (CW - gap * 3) / 4;
    const by = 890;
    STATS.forEach((s, i) => {
      const x = L + i * (bw + gap);
      const isTop = values[i] === top;
      sticker(ctx, () => roundRect(ctx, x, by, bw, 92, 14), isTop ? (gold ? C.goldLight : C.mustard) : C.cream, {
        shadow: isTop ? 6 : 0,
        stroke: 5,
      });
      pixels(ctx, ICONS[s.key], x + 18, by + 19, 6, C.ink);
      ctx.fillStyle = C.ink;
      ctx.textAlign = 'right';
      ctx.font = `800 54px ${BODY}`;
      ctx.fillText(String(values[i]), x + bw - 18, by + 66);
      ctx.textAlign = 'center';
      ctx.font = `800 21px ${BODY}`;
      ctx.letterSpacing = '1px';
      ctx.fillStyle = isTop ? C.redText : C.inkSoft;
      ctx.fillText(s.label.toUpperCase(), x + bw / 2, by + 126);
      ctx.letterSpacing = '0px';
    });

    /* funny line */
    ctx.fillStyle = C.ink;
    ctx.textAlign = 'center';
    ctx.font = `700 38px ${BODY}`;
    const lines = wrap(ctx, '“' + ch.lines[v.line] + '”', CW - 60).slice(0, 2);
    const ly = lines.length === 1 ? 1086 : 1066;
    lines.forEach((t, i) => ctx.fillText(t, W / 2, ly + i * 46));

    /* greeting ticket */
    const greet = ch.greetings[v.greeting];
    ctx.font = `500 42px ${TITLE}`;
    const gw = Math.min(ctx.measureText(greet).width + 110, CW);
    fitFont(ctx, greet, 500, TITLE, 42, gw - 110);
    ctx.save();
    ctx.translate(W / 2, 1180);
    ctx.rotate((-2 * Math.PI) / 180);
    sticker(ctx, () => framePath(ctx, 'ticket', -gw / 2, -38, gw, 76), C.red, { shadow: 6, stroke: 5 });
    ctx.fillStyle = C.cream;
    ctx.textAlign = 'center';
    ctx.fillText(greet, 0, 14);
    ctx.restore();

    /* footer: site URL */
    ctx.font = `500 28px ${TITLE}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = gold ? C.ink : st.footer;
    ctx.fillText(SITE.label, W / 2, H - 26);
    const uw = ctx.measureText(SITE.label).width;
    pixels(ctx, SPARKLE, W / 2 - uw / 2 - 44, H - 51, 4, gold ? C.ink : st.footer);
    pixels(ctx, SPARKLE, W / 2 + uw / 2 + 16, H - 51, 4, gold ? C.ink : st.footer);

    /* golden: sparkles over everything */
    if (gold) {
      const sp = [[70, 70], [1010, 300], [60, 640], [1020, 760], [130, 1240], [960, 1210], [520, 40], [1000, 1000]];
      sp.forEach(([x, y], i) => pixels(ctx, SPARKLE, x - 14, y - 14, i % 2 ? 4 : 6, '#FFFFFF'));
    }

    return canvas;
  }

  window.XMAS.card = { pickVariant, drawCard, hash, W, H };
})();
