/* The wish card: a 1080x1920 picture made for Stories.
   Lead-ins ("In 2027, I will") are pixel type, the wish itself is a large serif, and the name is
   engraved on the snow globe's plate, with a small credit under it. Top and bottom 250px hold no words: Story buttons sit there. */
(function () {
  const X = (window.XMAS = window.XMAS || {});
  const ROOT = X.ROOT || new URL('..', document.currentScript.src).href;
  const W = 1080, H = 1920;
  const SAFE_TOP = 250, TEXT_BOTTOM = 825, MAX_W = 888;
  const PLATE = { x: 540, y: 1492, w: 254 };
  const CREDIT = { by: 'Created by ', who: '@melfanzaa', y: 1664 };
  const SERIF = '"Libre Caslon Display", "Libre Caslon Text", Georgia, serif';
  const PIXEL = '"Jersey 15", monospace';
  const CREAM = '#FBF1DC', GOLD = '#F2BE62';

  const loadImage = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

  // Straight quotes and three dots become the real characters.
  const tidy = (t) => String(t).replace(/\s+/g, ' ').trim().replace(/(\w)'(\w)/g, '$1’$2').replace(/\.\.\./g, '…');

  // Break text into lines of similar length, so no word is left alone on the last line.
  function wrap(g, text, max, force) {
    // force: at the smallest size, cut a word that is still wider than the card.
    const cut = (w) => {
      const out = [''];
      Array.from(w).forEach((ch) => { const i = out.length - 1; if (out[i] && g.measureText(out[i] + ch).width > max) out.push(ch); else out[i] += ch; });
      return out;
    };
    const words = text.split(' ').flatMap((w) => (force ? cut(w) : [w]));
    const fit = (limit) => {
      const lines = [''];
      words.forEach((w) => {
        const i = lines.length - 1, next = lines[i] ? `${lines[i]} ${w}` : w;
        if (g.measureText(next).width <= limit || !lines[i]) lines[i] = next; else lines.push(w);
      });
      return lines;
    };
    const n = fit(max).length;
    let lo = 0, hi = max;
    for (let i = 0; i < 12; i++) { const mid = (lo + hi) / 2; if (fit(mid).length <= n && words.every((w) => g.measureText(w).width <= mid)) hi = mid; else lo = mid; }
    return fit(hi);
  }

  function layout(g, parts, size, force) {
    g.letterSpacing = `${-0.012 * size}px`;
    g.font = `400 ${size}px ${SERIF}`;
    const lead = 54, line = size * 1.06;
    let h = 0, ok = true;
    const blocks = parts.map((p, i) => {
      const lines = wrap(g, p.text, MAX_W, force);
      if (lines.some((l) => g.measureText(l).width > MAX_W) || lines.length > 3) ok = false;
      const top = h + (i ? 60 : 0);
      h = top + lead + 14 + lines.length * line;
      return { ...p, lines, top };
    });
    return { blocks, h, lead, line, ok };
  }

  // parts: [{ lead: 'This Christmas, I will', text: 'slow down.' }, …]. Always drawn as plain text.
  async function draw(canvas, { id, scene = 'night', thing = 'tree', name, parts }) {
    const clean = parts.map((p) => ({ lead: tidy(p.lead), text: tidy(p.text) })).filter((p) => p.text);
    const [photo] = await Promise.all([
      loadImage(new URL(`assets/wish/${id}-${scene}-${thing}.jpg`, ROOT).href),
      document.fonts.load(`400 120px ${SERIF}`, 'wish’'), document.fonts.load(`400 54px ${PIXEL}`, 'wish’'),
    ]);
    canvas.width = W; canvas.height = H;
    const g = canvas.getContext('2d');
    g.drawImage(photo, 0, 0, W, H);

    let size = 136, box = layout(g, clean, size);
    while ((box.h > TEXT_BOTTOM - SAFE_TOP || !box.ok) && size > 56) { size -= 4; box = layout(g, clean, size); }
    if (!box.ok) box = layout(g, clean, size, true);

    const y0 = SAFE_TOP + (TEXT_BOTTOM - SAFE_TOP - box.h) / 2;
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    box.blocks.forEach((b) => {
      g.font = `400 ${box.lead}px ${PIXEL}`; g.letterSpacing = '2px'; g.fillStyle = GOLD;
      g.fillText(b.lead, W / 2, y0 + b.top + box.lead * 0.72);
      g.font = `400 ${size}px ${SERIF}`; g.letterSpacing = `${-0.012 * size}px`; g.fillStyle = CREAM;
      b.lines.forEach((l, i) => g.fillText(l, W / 2, y0 + b.top + box.lead + 14 + box.line * i + size * 0.8));
    });

    // Name, engraved: a light lower edge under dark letters.
    const who = Array.from(tidy(name)).slice(0, 12).join('');
    let s = 54;
    g.letterSpacing = '1px';
    do { g.font = `400 ${s}px ${PIXEL}`; s -= 2; } while (g.measureText(who).width > PLATE.w && s > 20);
    g.textBaseline = 'middle';
    g.fillStyle = 'rgba(255,232,180,.65)'; g.fillText(who, PLATE.x, PLATE.y + 2);
    g.fillStyle = '#3A1E08'; g.fillText(who, PLATE.x, PLATE.y);

    const shade = g.createLinearGradient(0, 1592, 0, H);
    const dark = scene === 'golden' ? 0.58 : 0.42;         // sunlit snow is brighter, so the credit needs more
    shade.addColorStop(0, 'rgba(0,0,0,0)'); shade.addColorStop(0.17, `rgba(0,0,0,${dark})`); shade.addColorStop(1, `rgba(0,0,0,${dark + 0.14})`);
    g.fillStyle = shade; g.fillRect(0, 1592, W, H - 1592);
    // Credit: two shades, so the handle is what you read.
    g.font = `400 40px ${PIXEL}`; g.letterSpacing = '1.5px'; g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const by = g.measureText(CREDIT.by).width, x = (W - by - g.measureText(CREDIT.who).width) / 2;
    g.fillStyle = CREAM; g.fillText(CREDIT.by, x, CREDIT.y);
    g.fillStyle = '#FFD27A'; g.fillText(CREDIT.who, x + by, CREDIT.y);
    return { size, lines: box.blocks.reduce((n, b) => n + b.lines.length, 0) };
  }

  X.wishCard = { draw, W, H };
})();
