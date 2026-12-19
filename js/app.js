/* Quiz flow: welcome → 6 questions → gift reveal → result card. */
(function () {
  const { ROOT, TYPES, THEMES, CHARACTERS, card, audio } = window.XMAS;
  const sfx = (name) => audio.sfx(name);
  const $ = (id) => document.getElementById(id);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const EASE = 'cubic-bezier(.23, 1, .32, 1)';
  const BULB_COLORS = ['#E8463C', '#E9A93A', '#F39AB0', '#F6EBCF', '#E8463C', '#E9A93A'];
  const ANSWER_COLORS = ['px-mustard', 'px-green', 'px-pink', 'px-red'];
  const MAX_NAME = 12;

  const state = { name: '', questions: [], picks: [], index: 0, busy: false };

  /* ---------- helpers ---------- */

  // Plain text only: trim, drop control characters, collapse spaces, cap at 12 characters.
  function cleanName(raw) {
    const text = String(raw || '').replace(/[\u0000-\u001f\u007f]/g, '').replace(/\s+/g, ' ').trim();
    return Array.from(text).slice(0, MAX_NAME).join('');
  }

  function shuffle(list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => { s.hidden = s.id !== id; });
    window.scrollTo(0, 0);
    document.documentElement.dataset.screen = id;
    document.dispatchEvent(new CustomEvent('xmas:screen', { detail: id }));   // js/scene.js moves the camera
  }

  // One-shot transition: run, then resolve. Reduced motion: opacity only.
  function animate(el, frames, opts) {
    if (reduceMotion.matches) {
      const fade = frames.map((f) => ({ opacity: f.opacity ?? 1 }));
      return el.animate(fade, { duration: 150, easing: 'linear', fill: 'both' }).finished;
    }
    return el.animate(frames, { easing: EASE, fill: 'both', ...opts }).finished;
  }

  const wait = (ms) => new Promise((r) => setTimeout(r, ms));

  /* ---------- welcome ---------- */

  function initWelcome() {
    // Challenge link: /elf/?from=Name (the result pages set data-result on <body>).
    const params = new URLSearchParams(location.search);
    const from = cleanName(params.get('from'));
    const typeId = document.body.dataset.result || params.get('got');
    const type = Object.values(TYPES).find((t) => t.id === typeId);
    if (from && type) {
      const banner = $('challenge');
      banner.textContent = `${from} got ${type.short}. What are you?`;
      banner.hidden = false;
    }

    const form = $('start-form');
    const input = $('name');
    const error = $('name-error');

    function setError(on) {
      error.hidden = !on;
      input.setAttribute('aria-invalid', on ? 'true' : 'false');
      input.setAttribute('aria-describedby', on ? 'name-hint name-error' : 'name-hint');
    }

    input.addEventListener('input', () => { if (!error.hidden && cleanName(input.value)) setError(false); });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.busy) return;
      const name = cleanName(input.value);
      if (!name) {
        sfx('error');
        setError(true);
        input.focus();
        return;
      }
      setError(false);
      state.name = name;
      sfx('start');
      if (audio.musicWanted && !audio.playing) audio.play(audio.songId);
      if (document.documentElement.classList.contains('is-3d')) {
        // Clear the form out of the way before the camera moves in.
        state.busy = true;
        input.blur();
        const out = $('welcome').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'both' });
        await out.finished;
        out.cancel();
        state.busy = false;
      }
      startQuiz();
    });
  }

  /* ---------- quiz ---------- */

  function startQuiz() {
    state.questions = THEMES.map((t) => {
      const v = t.variants[Math.floor(Math.random() * t.variants.length)];
      const options = shuffle(v.a.map((text, i) => ({ text, type: 'ABCD'[i] })));
      return { id: v.id, text: v.q, options };
    });
    state.picks = [];
    state.index = 0;
    buildLights();
    show('quiz');
    renderQuestion();
    $('q-text').focus({ preventScroll: true });
  }

  function buildLights() {
    const ns = 'http://www.w3.org/2000/svg';
    const u = 3.5;
    const bulb = [
      '..KK..',
      '..KK..',
      '.KKKK.',
      'KGGGGK',
      'KGSGGK',
      'KGGGGK',
      '.KGGK.',
      '..KK..',
    ];
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 300 46');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('shape-rendering', 'crispEdges');
    const wire = document.createElementNS(ns, 'path');
    wire.setAttribute('d', 'M0 8 Q 25 20 50 10 T 100 10 T 150 10 T 200 10 T 250 10 T 300 10');
    wire.setAttribute('fill', 'none');
    wire.setAttribute('stroke', '#5E8574');
    wire.setAttribute('stroke-width', '3');
    wire.setAttribute('shape-rendering', 'auto');
    svg.append(wire);
    for (let i = 0; i < 6; i++) {
      const g = document.createElementNS(ns, 'g');
      g.setAttribute('class', 'bulb');
      g.style.setProperty('--c', BULB_COLORS[i]);
      const x0 = 25 + i * 50 - 3 * u;
      const y0 = 10;
      bulb.forEach((row, r) => {
        [...row].forEach((ch, c) => {
          if (ch === '.') return;
          const rect = document.createElementNS(ns, 'rect');
          rect.setAttribute('x', x0 + c * u);
          rect.setAttribute('y', y0 + r * u);
          rect.setAttribute('width', u);
          rect.setAttribute('height', u);
          if (ch === 'K') rect.setAttribute('fill', '#1E1A17');
          else rect.setAttribute('class', ch === 'S' ? 'shine' : 'glass');
          g.append(rect);
        });
      });
      svg.append(g);
    }
    const box = $('lights');
    box.replaceChildren(svg);
  }

  function updateLights() {
    const n = state.index + 1;
    const bulbs = $('lights').querySelectorAll('.bulb');
    bulbs.forEach((b, i) => {
      const wasOn = b.classList.contains('on');
      const on = i < n;
      b.classList.toggle('on', on);
      b.classList.toggle('current', i === n - 1);
      b.classList.remove('just-on');
      if (on && !wasOn) {
        void b.getBBox();
        b.classList.add('just-on');
      }
    });
    const bar = $('lights');
    document.dispatchEvent(new CustomEvent('xmas:progress', { detail: n }));
    bar.setAttribute('aria-valuenow', String(n));
    bar.setAttribute('aria-valuetext', `Question ${n} of 6`);
  }

  const TICK = '<svg class="tick" viewBox="0 0 9 6" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M7 0h2v1H7zM6 1h2v1H6zM5 2h2v1H5zM0 3h2v1H0zM4 3h2v1H4zM1 4h4v1H1zM2 5h2v1H2z"/></svg>';

  function renderQuestion() {
    const q = state.questions[state.index];
    const picked = state.picks[state.index];
    const heading = $('q-text');
    heading.replaceChildren();
    const count = document.createElement('span');
    count.className = 'sr-only';
    count.textContent = `Question ${state.index + 1} of 6: `;
    heading.append(count, document.createTextNode(q.text));

    const list = $('answers');
    list.replaceChildren();
    q.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `px ${ANSWER_COLORS[i]} answer`;
      btn.setAttribute('aria-pressed', picked === opt.type ? 'true' : 'false');
      const cursor = document.createElement('span');
      cursor.className = 'cursor';
      cursor.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.className = 'label-text';
      label.textContent = opt.text;
      btn.append(cursor, label);
      btn.insertAdjacentHTML('beforeend', TICK);
      btn.addEventListener('click', () => choose(opt.type, btn));
      list.append(btn);
    });

    $('back').setAttribute('aria-label', state.index === 0 ? 'Back to start' : 'Previous question');
    updateLights();
  }

  async function swapQuestion(dir) {
    const panel = $('q-panel');
    const d = 8 * dir;
    await animate(panel, [{ opacity: 1, transform: 'translateX(0)' }, { opacity: 0, transform: `translateX(${-d}px)` }], { duration: 150 });
    renderQuestion();
    await animate(panel, [{ opacity: 0, transform: `translateX(${d}px)` }, { opacity: 1, transform: 'translateX(0)' }], { duration: 250 });
    panel.getAnimations().forEach((a) => a.cancel());
    $('q-text').focus({ preventScroll: true });
  }

  async function choose(type, btn) {
    if (state.busy) return;
    state.busy = true;
    sfx('select');
    state.picks[state.index] = type;
    $('answers').querySelectorAll('.answer').forEach((b) => {
      b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      b.disabled = true;
    });
    await wait(220);                       // let the pick register before moving on
    if (state.index < state.questions.length - 1) {
      state.index += 1;
      sfx('next');
      await swapQuestion(1);
    } else {
      await reveal();
    }
    state.busy = false;
  }

  async function goBack() {
    if (state.busy) return;
    sfx('back');
    if (state.index === 0) {
      show('welcome');
      $('name').focus();
      return;
    }
    state.busy = true;
    state.index -= 1;
    await swapQuestion(-1);
    state.busy = false;
  }

  /* ---------- scoring ---------- */

  // Most picks wins; on a tie, the type whose latest pick came later wins.
  function score(picks) {
    const counts = { A: 0, B: 0, C: 0, D: 0 };
    const last = { A: -1, B: -1, C: -1, D: -1 };
    picks.forEach((t, i) => { counts[t] += 1; last[t] = i; });
    const winner = 'ABCD'.split('').sort((a, b) => counts[b] - counts[a] || last[b] - last[a])[0];
    return { winner, counts };
  }

  /* ---------- reveal ---------- */

  async function reveal() {
    const { winner, counts } = score(state.picks);
    const type = TYPES[winner];
    const ch = CHARACTERS[winner];
    const status = $('reveal-status');
    const gift = document.querySelector('.gift');
    const lid = document.querySelector('.gift-lid');
    const char = $('reveal-char');

    status.textContent = 'Unwrapping your card…';
    [gift, lid, char].forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
    char.style.opacity = '0';
    char.src = new URL(ch.sprite, ROOT).href;
    show('reveal');

    // Start drawing the card now so it is ready when the reveal ends.
    const ready = drawResult(winner, counts);

    const stage = window.XMAS.stage;
    if (stage) {
      // 3D: the gift drops out of the machine. The player can spin the character, then asks for the card.
      const next = $('see-card');
      const hint = $('spin-hint');
      next.hidden = hint.hidden = false;
      [next, hint].forEach((el) => el.classList.add('is-waiting'));
      next.disabled = true;
      await stage.reveal({ id: type.id, sprite: ch.sprite, sfx });
      status.textContent = `You’re ${type.name.replace(/^The /, 'the ')}!`;
      sfx('fanfare');
      [next, hint].forEach((el) => el.classList.remove('is-waiting'));
      next.disabled = false;
      next.focus({ preventScroll: true });
      await new Promise((go) => next.addEventListener('click', go, { once: true }));
      next.hidden = hint.hidden = true;
      sfx('next');
      await ready;
      show('result');
      $('result-title').focus({ preventScroll: true });
      if (state.result.golden) sfx('sparkle');
      window.XMAS.stage?.deal({ canvas: $('card'), golden: state.result.golden });
      return;
    }

    if (reduceMotion.matches) {
      await wait(900);
      sfx('pop');
      await Promise.all([
        lid.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'both' }).finished,
        char.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'both' }).finished,
      ]);
    } else {
      // ~2s shake, building up, then the lid pops and the character jumps out.
      const shake = { duration: 650, iterations: 3, easing: 'linear' };
      for (let i = 0; i < 9; i++) setTimeout(() => sfx('rattle'), i * 217);
      await gift.animate([
        { rotate: '0deg' }, { rotate: '-3deg' }, { rotate: '3deg' }, { rotate: '-5deg' },
        { rotate: '5deg' }, { rotate: '-6deg' }, { rotate: '0deg' },
      ], shake).finished;
      sfx('pop');
      lid.animate([
        { transform: 'translateY(0) rotate(0)', opacity: 1 },
        { transform: 'translateY(-150px) rotate(-24deg)', opacity: 0 },
      ], { duration: 450, easing: EASE, fill: 'both' });
      await char.animate([
        { opacity: 0, transform: 'translateY(90px) scale(.8)' },
        { opacity: 1, transform: 'translateY(0) scale(1)' },
      ], { duration: 520, easing: 'cubic-bezier(.34, 1.45, .64, 1)', fill: 'both' }).finished;   // a rare celebration may overshoot
    }

    status.textContent = `You’re ${type.name.replace(/^The /, 'the ')}!`;
    sfx('fanfare');
    if (state.result.golden) sfx('sparkle');
    await Promise.all([ready, wait(1400)]);
    show('result');
    $('result-title').focus?.();
  }

  /* ---------- result ---------- */

  async function drawResult(winner, counts) {
    const ch = CHARACTERS[winner];
    const questionIds = state.questions.map((q) => q.id);
    const variant = card.pickVariant({ name: state.name, questionIds, answers: state.picks });
    const canvas = $('card');
    state.result = { winner, golden: variant.golden, drawn: card.drawCard(canvas, { type: winner, name: state.name, counts, variant }) };
    resetActions();
    await state.result.drawn;
    const stats = ['Chaos', 'Cozy', 'Giving', 'Grump'].map((l, i) => `${l} ${40 + 10 * counts['ABCD'[i]]}`).join(', ');
    canvas.setAttribute('aria-label',
      `${state.name}’s card: ${ch.name}. ${stats}. “${ch.lines[variant.line]}” ${ch.greetings[variant.greeting]}${variant.golden ? ' Golden card.' : ''}`);
  }

  /* ---------- save and share ---------- */

  const TICK_SVG = '<svg class="btn-tick" viewBox="0 0 9 6" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M7 0h2v1H7zM6 1h2v1H6zM5 2h2v1H5zM0 3h2v1H0zM4 3h2v1H4zM1 4h4v1H1zM2 5h2v1H2z"/></svg>';
  let revertTimer = 0;

  function setLabel(btn, text, tick = false) {
    btn.replaceChildren();
    if (tick) btn.insertAdjacentHTML('beforeend', TICK_SVG);
    btn.append(document.createTextNode(text));
  }

  function announce(text) {
    const live = $('result-live');
    live.textContent = '';
    requestAnimationFrame(() => { live.textContent = text; });
  }

  function resetActions() {
    clearTimeout(revertTimer);
    setLabel($('save'), 'Save card');
    setLabel($('challenge-btn'), 'Challenge a friend');
    $('save').disabled = false;
    $('copy-fallback').hidden = true;
    $('save-error').hidden = true;
  }

  // Letters and digits only, so the file name is safe everywhere.
  function slug(text) {
    return String(text).normalize('NFKD').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase();
  }

  async function saveCard() {
    const btn = $('save');
    if (btn.disabled || !state.result) return;
    btn.disabled = true;
    setLabel(btn, 'Saving…');
    $('save-error').hidden = true;
    try {
      await state.result.drawn;               // the card waits for fonts before it draws
      const blob = await new Promise((resolve, reject) =>
        $('card').toBlob((b) => (b ? resolve(b) : reject(new Error('empty'))), 'image/png'));
      const type = TYPES[state.result.winner];
      const file = ['christmas-personality', slug(type.short), slug(state.name)].filter(Boolean).join('-') + '.png';
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setLabel(btn, 'Card saved', true);
      sfx('save');
      announce('Card saved as an image.');
    } catch (err) {
      sfx('error');
      setLabel(btn, 'Save card');
      $('save-error').hidden = false;
    }
    btn.disabled = false;
    clearTimeout(revertTimer);
    revertTimer = setTimeout(() => setLabel(btn, 'Save card'), 2500);
  }

  function challengeLink() {
    const type = TYPES[state.result.winner];
    // ROOT is wherever the site is served from, so links work locally and on GitHub Pages.
    const url = new URL(type.id + '/', ROOT);
    url.searchParams.set('from', state.name);
    return url.href;
  }

  async function challenge() {
    if (!state.result) return;
    sfx('select');
    const type = TYPES[state.result.winner];
    const url = challengeLink();
    const text = `I got ${type.short}. What are you?`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'What’s your Christmas personality?', text, url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;   // closed the share sheet
      }
    }
    copyLink(url);
  }

  async function copyLink(url) {
    const btn = $('challenge-btn');
    // The tick shows straight away; it reverts if the clipboard says no.
    setLabel(btn, 'Link copied', true);
    clearTimeout(revertTimer);
    try {
      await navigator.clipboard.writeText(url);
      announce('Link copied. Paste it to a friend.');
      revertTimer = setTimeout(() => setLabel(btn, 'Challenge a friend'), 2500);
    } catch (err) {
      setLabel(btn, 'Challenge a friend');
      const field = $('copy-field');
      field.value = url;
      $('copy-fallback').hidden = false;
      field.focus();
      field.select();
    }
  }

  async function playAgain() {
    sfx('select');
    show('welcome');
    $('name').value = state.name;
    $('name').focus();
  }

  /* ---------- game controls: D-pad, A, B, keyboard ---------- */

  let cursorEl = null;

  function activeRoot() {
    const box = $('jukebox');
    return box.open ? box : document.querySelector('.screen:not([hidden])');
  }

  // Everything the player can land on in the current screen, in reading order.
  function targets() {
    return [...activeRoot().querySelectorAll('button, input')]
      .filter((el) => !el.disabled && el.offsetParent !== null && el.type !== 'hidden');
  }

  function setCursor(el) {
    document.querySelectorAll('.is-cursor').forEach((e) => e.classList.remove('is-cursor'));
    cursorEl = el;
    if (!el) return;
    el.classList.add('is-cursor');
    el.focus({ preventScroll: true });
    el.scrollIntoView({ block: 'nearest' });
  }

  function move(dir) {
    const list = targets();
    if (!list.length) return;
    let i = list.indexOf(document.activeElement);
    if (i === -1) i = list.indexOf(cursorEl);
    i = i === -1 ? (dir > 0 ? 0 : list.length - 1) : (i + dir + list.length) % list.length;
    sfx('move');
    setCursor(list[i]);
  }

  // A: press what the cursor is on; with no cursor, press the screen's main button.
  function pressA() {
    const list = targets();
    const el = [document.activeElement, cursorEl].find((x) => x && list.includes(x));
    if (el) {
      if (el.matches('input[type="text"]')) el.form?.requestSubmit();
      else el.click();
      return;
    }
    const primary = activeRoot().querySelector('[data-primary]');
    if (primary && !primary.disabled && primary.offsetParent !== null) primary.click();
    else move(1);
  }

  // B: go back, or close the jukebox.
  function pressB() {
    if ($('jukebox').open) { $('jukebox').close(); return; }
    if (!$('quiz').hidden) { goBack(); return; }
    sfx('error');
  }

  // Show a deck button pressed for a moment when the keyboard does the same thing.
  function flash(el) {
    if (!el) return;
    el.classList.add('is-down');
    setTimeout(() => el.classList.remove('is-down'), 120);
  }

  function initControls() {
    document.querySelectorAll('.dpad-btn').forEach((b) => {
      b.addEventListener('click', () => move(Number(b.dataset.dir)));
    });
    $('btn-a').addEventListener('click', pressA);
    $('btn-b').addEventListener('click', pressB);

    // A tap anywhere else hands control back to the pointer.
    document.addEventListener('pointerdown', (e) => {
      audio.unlock();
      if (!e.target.closest('.deck')) {
        document.querySelectorAll('.is-cursor').forEach((x) => x.classList.remove('is-cursor'));
        cursorEl = null;
      }
    }, { passive: true });

    document.addEventListener('keydown', (e) => {
      audio.unlock();
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      const t = e.target;
      const typing = t.matches('input[type="text"]');
      if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !typing && !t.matches('input[type="radio"]')
          && (t === document.body || t.matches('button'))) {
        e.preventDefault();
        move(e.key === 'ArrowUp' ? -1 : 1);
        flash(document.querySelector(e.key === 'ArrowUp' ? '.dpad-up' : '.dpad-down'));
      } else if (e.key === 'Escape' && !$('jukebox').open && !typing && !$('quiz').hidden) {
        flash($('btn-b'));
        pressB();
      }
    });
  }

  /* ---------- music and sound ---------- */

  function syncAudioUI() {
    const playing = audio.playing;
    const title = audio.songTitle;
    $('now-playing-text').textContent = playing ? title : 'Music off';
    $('music-btn').classList.toggle('is-on', playing);
    $('music-btn').setAttribute('aria-label', playing ? `Music: ${title}` : 'Music: off');
    $('now-playing').setAttribute('aria-label', playing ? `Now playing: ${title}. Choose a song` : 'Music off. Choose a song');
    setLabel($('music-toggle'), playing ? 'Pause music' : 'Play music');
    document.body.classList.toggle('is-playing', playing);
    document.querySelectorAll('#songs input').forEach((r) => { r.checked = r.value === audio.songId; });
    const sound = $('sound-btn');
    sound.setAttribute('aria-pressed', String(audio.sfxOn));
    sound.setAttribute('aria-label', 'Sound effects');
  }

  function initAudio() {
    const list = $('songs');
    audio.songs.forEach((song) => {
      const row = document.createElement('label');
      row.className = 'song';
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'song';
      input.value = song.id;
      const name = document.createElement('span');
      name.className = 'song-name';
      name.textContent = song.title;
      const eq = document.createElement('span');
      eq.className = 'eq';
      eq.setAttribute('aria-hidden', 'true');
      eq.append(document.createElement('i'), document.createElement('i'), document.createElement('i'));
      row.append(input, name, eq);
      input.addEventListener('change', () => { if (input.checked) audio.play(song.id); });
      list.append(row);
    });

    const box = $('jukebox');
    const openJukebox = () => {
      sfx('open');
      syncAudioUI();
      box.showModal();
    };
    $('music-btn').addEventListener('click', openJukebox);
    $('now-playing').addEventListener('click', openJukebox);
    $('music-toggle').addEventListener('click', () => {
      if (audio.playing) audio.pause();
      else audio.play(audio.songId);
    });
    $('jukebox-close').addEventListener('click', () => box.close());
    box.addEventListener('close', () => sfx('close'));
    // Tap outside the window to close it.
    box.addEventListener('click', (e) => {
      const r = box.getBoundingClientRect();
      const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      if (e.target === box && outside && e.detail > 0) box.close();
    });

    $('sound-btn').addEventListener('click', () => {
      audio.setSfx(!audio.sfxOn);
      sfx('select');
      syncAudioUI();
    });

    audio.onChange(syncAudioUI);
    syncAudioUI();
  }

  /* ---------- wire up ---------- */

  initWelcome();
  initControls();
  initAudio();
  $('back').addEventListener('click', goBack);
  $('again').addEventListener('click', playAgain);
  $('save').addEventListener('click', saveCard);
  $('challenge-btn').addEventListener('click', challenge);
  $('copy-field').addEventListener('focus', (e) => e.target.select());
  window.XMAS.app = { score, cleanName };
})();
