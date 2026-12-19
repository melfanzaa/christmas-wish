/* Flow: welcome → the letter room (name and coat) → 5 chapters (a scene, a question, what the answer changes) → edit the wish → gift reveal → wish card. */
(function () {
  const { ROOT, KEEPERS, QUESTIONS, LEADS, pickScene, pickThing, say, makeWish, wishCard, audio, story } = window.XMAS;
  const sfx = (name) => audio.sfx(name);
  const $ = (id) => document.getElementById(id);
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const EASE = 'cubic-bezier(.23, 1, .32, 1)';
  const BULB_COLORS = ['#E8463C', '#E9A93A', '#F39AB0', '#F6EBCF', '#E8463C', '#E9A93A'];
  const ANSWER_COLORS = ['px-mustard', 'px-green', 'px-pink', 'px-red'];
  const MAX_NAME = 12;
  const STEPS = 6;                          // six lights: five questions, then the wish

  const state = { name: '', questions: [], picks: [], index: 0, wishFrom: '', busy: false };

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
    // Invite link: /elf/?from=Name. The wish itself is never in the link.
    const params = new URLSearchParams(location.search);
    const from = cleanName(params.get('from'));
    if (from) {
      const banner = $('challenge');
      banner.textContent = `${from} made a wish. What’s yours?`;
      banner.hidden = false;
    }

    $('start-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.busy) return;
      sfx('start');
      if (audio.musicWanted && !audio.playing) audio.play(audio.songId);
      if (document.documentElement.classList.contains('is-3d')) {
        // Clear the button out of the way before the camera moves in.
        state.busy = true;
        const out = $('welcome').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 150, easing: 'ease-out', fill: 'both' });
        await out.finished;
        out.cancel();
        state.busy = false;
      }
      startQuiz();
    });
  }

  /* ---------- the letter room: name and coat ---------- */

  function initProfile() {
    const input = $('name'), error = $('name-error'), hero = $('hero'), coats = $('coats');

    function setError(on) {
      error.hidden = !on;                    // takes the label's line, so the card keeps its size
      $('name-label').classList.toggle('sr-only', on);
      input.setAttribute('aria-invalid', on ? 'true' : 'false');
      input.setAttribute('aria-describedby', on ? 'name-hint name-error' : 'name-hint');
    }
    const hop = () => {
      if (!reduceMotion.matches) hero.animate([{ translate: '0 0' }, { translate: '0 -8px' }, { translate: '0 0' }], { duration: 240, easing: 'steps(4, end)' });
    };
    const wear = (n) => {
      state.coat = n;
      story.dress(n, hero);
      [...coats.children].forEach((b, i) => b.setAttribute('aria-pressed', i === n ? 'true' : 'false'));
    };
    story.coats.forEach((c, n) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'coat'; b.style.setProperty('--coat', c.B);
      b.setAttribute('aria-label', `${c.name} coat`);
      b.addEventListener('click', () => { sfx('move'); wear(n); hop(); });
      coats.append(b);
    });
    wear(0);

    input.addEventListener('input', () => { sfx('type'); hop(); if (!error.hidden && cleanName(input.value)) setError(false); });
    $('profile').addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.busy) return;
      const name = cleanName(input.value);
      if (!name) { sfx('error'); setError(true); input.focus(); return; }
      setError(false);
      state.name = name;
      state.busy = true;
      input.blur();                          // close the phone keyboard
      sfx('select');
      const card = $('profile');
      await animate(card, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-12px)' }], { duration: 150 });
      stageMode('tale');
      card.getAnimations().forEach((a) => a.cancel());
      $('chapter').hidden = true;
      story.react({});
      setTimeout(() => sfx('next'), 1300);   // the bag lands on their back
      await tell(story.hello.after(name), 2200);
      state.index = 0;
      state.busy = false;
      $('chapter').classList.remove('is-sign');
      openChapter();
    });
  }

  // asking: skip the elf's line and go straight to the card (coming back from chapter one).
  async function openHello(asking = false) {
    state.index = -1;
    updateLights();
    if (!asking) {
      stageMode('tale');
      $('chapter').textContent = story.hello.title;
      $('chapter').classList.add('is-sign');
      tale.full = story.hello.text; setTale(0);
    }
    story.show('hello', [], asking ? 0 : taleFloor());
    if (!asking) {
      await docked();
      if ($('quiz').hidden || state.index !== -1) return;
      story.show('hello', [], taleFloor());
      if (!(await tell(story.hello.text))) return;
    }
    stageMode('hello');
    // On a phone the keyboard would cover the room at once, so let the player tap the field.
    (onPhone ? $('profile-title') : $('name')).focus({ preventScroll: true });
    const card = $('profile');
    await animate(card, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 300 });
    card.getAnimations().forEach((a) => a.cancel());
  }

  /* ---------- quiz ---------- */

  function startQuiz() {
    state.questions = QUESTIONS.map((q) => ({
      ...q,
      options: shuffle(q.a.map((list, i) => {
        const o = list[Math.floor(Math.random() * list.length)];
        return { ...(o.t ? o : { t: o }), type: 'ABCD'[i] };
      })),
    }));
    state.picks = [];
    state.wishFrom = '';
    state.index = 0;
    buildLights();
    document.activeElement?.blur();
    show('quiz');
    openHello();
  }

  /* ---------- the story ---------- */

  const tale = { typing: 0, full: '', go: null, run: 0 };

  // The 3D camera takes a moment to reach the machine's screen. Wait, so no words are missed.
  async function docked() {
    const h = document.documentElement.classList;
    for (let i = 0; i < 80 && h.contains('is-3d') && !h.contains('is-docked'); i++) await wait(50);
  }

  // The whole line is there from the start, so it never moves; the letters still to come are see-through.
  function setTale(n) {
    const rest = document.createElement('span');
    rest.className = 'to-come';
    rest.textContent = tale.full.slice(n);
    $('tale-text').replaceChildren(document.createTextNode(tale.full.slice(0, n)), rest);
    $('tale').classList.toggle('is-done', n >= tale.full.length);
  }

  function finishTale() { clearInterval(tale.typing); tale.typing = 0; setTale(tale.full.length); }

  // Shows one line and waits for a tap. With `auto`, it also goes on by itself.
  function tell(text, auto = 0) {
    const box = $('tale'), run = ++tale.run;
    clearInterval(tale.typing);
    tale.full = text;
    box.setAttribute('aria-label', text);
    box.hidden = false;
    let n = 0;
    setTale(0);
    if (reduceMotion.matches) finishTale();
    else tale.typing = setInterval(() => { n += 1; if (n % 3 === 0) sfx('type'); if (n >= text.length) finishTale(); else setTale(n); }, 24);
    box.focus({ preventScroll: true });
    return new Promise((done) => {
      tale.go = () => { if (tale.run === run) { clearInterval(tale.typing); tale.typing = 0; tale.go = null; done(true); } };
      tale.cancel = () => { clearInterval(tale.typing); tale.typing = 0; tale.go = null; tale.run += 1; done(false); };
      if (auto && !reduceMotion.matches) setTimeout(() => tale.go && tale.run === run && tale.go(), text.length * 24 + auto);
    });
  }

  // A tap anywhere on the screen: first finish the line, then go on.
  function tapTale(quiet = false) {
    if (!tale.go) return;
    if (tale.typing) { finishTale(); return; }
    if (!quiet) sfx('select');
    tale.go();
  }

  // How much of the screen's bottom the words cover, so the characters stand above them.
  const taleFloor = () => $('story').getBoundingClientRect().bottom - $('tale').getBoundingClientRect().top + 36;

  function stageMode(mode) {                 // tale: the scene is clear. ask: it steps back behind the question.
    $('quiz').dataset.mode = mode;
    const asking = mode !== 'tale';
    $('profile').hidden = mode !== 'hello';
    $('q-panel').hidden = !asking || mode === 'hello';
    $('tale').hidden = asking;
    $('chapter').hidden = asking;
  }

  async function openChapter() {
    const ch = story.chapters[state.index], at = state.index;
    stageMode('tale');
    $('chapter').textContent = ch.title;
    updateLights();
    tale.full = ch.text; setTale(0);
    story.show(at, state.picks.slice(0, at), taleFloor());
    await docked();
    if ($('quiz').hidden || state.index !== at) return;
    story.show(at, state.picks.slice(0, at), taleFloor());      // from the beginning, now that it can be seen
    if (!(await tell(ch.text))) return;
    renderQuestion();
    stageMode('ask');
    $('q-text').focus({ preventScroll: true });
    const panel = $('q-panel');
    await animate(panel, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 250 });
    panel.getAnimations().forEach((a) => a.cancel());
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
    bar.setAttribute('aria-valuetext', n ? `Step ${n} of ${STEPS}` : 'Not started');
  }

  const TICK = '<svg class="tick" viewBox="0 0 9 6" aria-hidden="true" shape-rendering="crispEdges"><path fill="currentColor" d="M7 0h2v1H7zM6 1h2v1H6zM5 2h2v1H5zM0 3h2v1H0zM4 3h2v1H4zM1 4h4v1H1zM2 5h2v1H2z"/></svg>';

  function renderQuestion() {
    const onWish = state.index === state.questions.length;
    $('answers').hidden = onWish;
    $('wish-form').hidden = !onWish;
    if (onWish) { renderWish(); return; }
    const q = state.questions[state.index];
    const picked = state.picks[state.index];
    const heading = $('q-text');
    heading.replaceChildren();
    const count = document.createElement('span');
    count.className = 'sr-only';
    count.textContent = `Question ${state.index + 1} of ${state.questions.length}: `;
    heading.append(count, document.createTextNode(q.q));

    const list = $('answers');
    list.replaceChildren();
    q.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `px ${ANSWER_COLORS[i]} answer`;
      btn.setAttribute('aria-pressed', picked === opt ? 'true' : 'false');
      const cursor = document.createElement('span');
      cursor.className = 'cursor';
      cursor.setAttribute('aria-hidden', 'true');
      const label = document.createElement('span');
      label.className = 'label-text';
      label.textContent = opt.t;
      btn.append(cursor, label);
      btn.insertAdjacentHTML('beforeend', TICK);
      btn.addEventListener('click', () => choose(opt, btn));
      list.append(btn);
    });

    $('back').setAttribute('aria-label', state.index === 0 ? 'Back to your name' : 'Previous question');
    updateLights();
  }

  /* ---------- the wish ---------- */

  const wishFields = () => [$('wish-a'), $('wish-b')];

  // Fields grow with their text, so the whole wish is always in view.
  function fitField(el) {
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }

  function renderWish() {
    $('q-text').textContent = 'Here’s your wish. Edit it if you like.';
    const key = state.picks.map((p) => p.t).join('|');
    if (key !== state.wishFrom) {           // same answers: keep what the player wrote
      state.wishFrom = key;
      makeWish(state.picks).forEach((text, i) => { wishFields()[i].value = text; });
    }
    $('wish-error').hidden = true;
    wishFields().forEach(fitField);
    $('back').setAttribute('aria-label', 'Previous question');
    updateLights();
  }

  function initStory() {
    story.mount($('story-canvas'));
    $('tale').addEventListener('click', (e) => { e.stopPropagation(); tapTale(); });
    $('display').addEventListener('click', () => tapTale());
  }

  function initWish() {
    const form = $('wish-form');
    wishFields().forEach((el) => {
      el.addEventListener('input', () => { fitField(el); $('wish-error').hidden = true; });
      el.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); el.blur(); } });
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (state.busy) return;
      const lines = wishFields().map((el) => el.value.replace(/\s+/g, ' ').trim());
      if (!lines.some(Boolean)) {
        sfx('error');
        $('wish-error').hidden = false;
        $('wish-a').focus();
        return;
      }
      state.busy = true;
      document.activeElement?.blur();       // close the phone keyboard before the gift drops
      sfx('select');
      state.wish = lines;
      await startMotion();
      try { await reveal(); } finally { stopMotion(); state.busy = false; }
    });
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

  async function choose(opt, btn) {
    if (state.busy) return;
    state.busy = true;
    sfx('select');
    state.picks[state.index] = opt;
    $('answers').querySelectorAll('.answer').forEach((b) => {
      b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
      b.disabled = true;
    });
    await wait(220);                       // let the pick register before moving on
    const at = state.index, panel = $('q-panel');
    await animate(panel, [{ opacity: 1 }, { opacity: 0 }], { duration: 150 });
    stageMode('tale');
    panel.getAnimations().forEach((a) => a.cancel());
    $('chapter').hidden = true;
    sfx(at === 4 ? 'sparkle' : 'next');
    story.react(opt);
    await tell(story.chapters[at].after(opt, say), 2000);
    state.index += 1;
    if (state.index < state.questions.length) { state.busy = false; openChapter(); return; }
    stageMode('wish');
    renderQuestion();
    await animate(panel, [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 250 });
    panel.getAnimations().forEach((a) => a.cancel());
    $('q-text').focus({ preventScroll: true });
    state.busy = false;
  }

  async function goBack() {
    if (state.busy) return;
    sfx('back');
    if (tale.go) tale.cancel();
    if (state.index < 0) {
      story.stop();
      show('welcome');
      focusStart();
      return;
    }
    if (state.index === 0) { openHello(true); return; }
    state.busy = true;
    state.index -= 1;
    const wasTale = $('quiz').dataset.mode === 'tale';
    story.show(state.index, state.picks.slice(0, state.index));
    if (wasTale) { renderQuestion(); stageMode('ask'); $('q-text').focus({ preventScroll: true }); }
    else { $('quiz').dataset.mode = 'ask'; await swapQuestion(-1); }
    state.busy = false;
  }

  /* ---------- scoring ---------- */

  // Most picks wins; on a tie, the type whose latest pick came later wins.
  function score(picks) {
    const counts = { A: 0, B: 0, C: 0, D: 0 };
    const last = { A: -1, B: -1, C: -1, D: -1 };
    picks.forEach((t, i) => { counts[t] += 1; last[t] = i; });
    const winner = 'ABCD'.split('').sort((a, b) => counts[b] - counts[a] || last[b] - last[a])[0];
    return winner;
  }

  /* ---------- shaking the phone ---------- */

  const motion = { on: false, last: null, at: 0, felt: null };

  function onMotion(e) {
    const a = e.accelerationIncludingGravity;
    if (!a || a.x === null) return;
    if (motion.last) {
      const jolt = Math.hypot(a.x - motion.last.x, a.y - motion.last.y, a.z - motion.last.z);
      const now = performance.now();
      if (jolt > 9 && now - motion.at > 90) {          // a real shake, not walking or turning the phone
        motion.at = now;
        window.XMAS.stage?.shake(0.125);
      }
    } else motion.felt?.();                            // the sensor works: say so on screen
    motion.last = { x: a.x, y: a.y, z: a.z };
  }

  // iPhones ask the player first, and only straight after a tap. Saying no is fine: tapping works too.
  async function startMotion() {
    const Motion = window.DeviceMotionEvent;
    if (!onPhone || !Motion || !window.XMAS.stage || motion.on) return;
    try { if (Motion.requestPermission && (await Motion.requestPermission()) !== 'granted') return; } catch { return; }
    motion.on = true; motion.last = null;
    window.addEventListener('devicemotion', onMotion);
  }

  function stopMotion() {
    window.removeEventListener('devicemotion', onMotion);
    motion.on = false; motion.last = motion.felt = null;
  }

  /* ---------- reveal ---------- */

  async function reveal() {
    const keeper = KEEPERS[score(state.picks.map((p) => p.type))];
    const sky = pickScene(state.name, state.picks.map((p) => p.t)), thing = pickThing(state.picks);
    const safe = `${keeper.name} kept the last wish safe for you.`;
    const status = $('reveal-status');
    const gift = document.querySelector('.gift');
    const lid = document.querySelector('.gift-lid');
    const char = $('reveal-char');

    status.textContent = 'Every light is on. The last wish is yours.';
    [gift, lid, char].forEach((el) => el.getAnimations().forEach((a) => a.cancel()));
    char.style.opacity = '0';
    char.src = new URL(keeper.sprite, ROOT).href;
    show('reveal');
    story.stop();

    // Start drawing the card now so it is ready when the reveal ends.
    const ready = drawResult(keeper, sky, thing);

    const stage = window.XMAS.stage;
    if (stage) {
      // 3D: the gift drops out of the machine. The player can shake the snow globe, then asks for the card.
      const next = $('see-card');
      const hint = $('spin-hint');
      next.hidden = hint.hidden = false;
      [next, hint].forEach((el) => el.classList.remove('is-waiting'));
      next.disabled = false;
      const meter = $('meter');
      let isOpen = false, tapped = 0;
      const shakeNow = () => { tapped = performance.now(); stage.shake(); };
      setLabel(next, 'Shake it!');
      hint.textContent = 'Tap fast to open it';
      motion.felt = () => { hint.textContent = 'Shake your phone, or tap'; };
      if (motion.last) motion.felt();
      meter.style.setProperty('--power', 0);
      meter.hidden = false;
      next.addEventListener('click', shakeNow);
      next.focus({ preventScroll: true });
      const opened = () => {
        isOpen = true;                // the panel is never empty: the words and the button are ready while the globe rises
        next.removeEventListener('click', shakeNow);
        motion.felt = null;
        meter.hidden = true;
        setLabel(next, 'See my wish');
        hint.textContent = motion.last ? 'Shake again for more snow' : 'Drag to shake the snow';
        status.textContent = safe;
      };
      const onShake = (power) => {
        meter.style.setProperty('--power', Math.floor(power * 10 + 0.001) / 10);
        if (power >= 1 && !isOpen && stage.prize.shaking?.done) {
          opened();
          if (onPhone) navigator.vibrate?.(60);
        }
      };
      // Fast taps that run on after the lid pops must not skip the globe: going on takes a tap after a short pause.
      let up = false;
      const goOn = new Promise((go) => {
        const onTap = () => {
          if (!isOpen) return;
          const now = performance.now(), late = now - tapped < 400;
          tapped = now;
          if (up && !late) { next.removeEventListener('click', onTap); go(); }
        };
        next.addEventListener('click', onTap);
      });
      await stage.reveal({ id: keeper.id, sprite: keeper.sprite, name: state.name, scene: sky, thing, sfx, onShake });
      if (!isOpen) opened();         // shaken open in the air, or the 3D stopped halfway
      sfx('fanfare');
      up = true;
      await goOn;
      next.hidden = hint.hidden = true;
      sfx('next');
      await ready;
      show('result');
      $('result-title').focus({ preventScroll: true });
      sfx('sparkle');
      window.XMAS.stage?.deal({ canvas: $('card') });
      return;
    }

    if (reduceMotion.matches) {
      await wait(400);
      sfx('pop');
      await Promise.all([
        lid.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, fill: 'both' }).finished,
        char.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, fill: 'both' }).finished,
      ]);
    } else {
      // ~1.2s shake, building up, then the lid pops and the character jumps out.
      const shake = { duration: 600, iterations: 2, easing: 'linear' };
      for (let i = 0; i < 6; i++) setTimeout(() => sfx('rattle'), i * 200);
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

    status.textContent = safe;
    sfx('fanfare');
    await Promise.all([ready, wait(1400)]);
    show('result');
    $('result-title').focus?.();
  }

  /* ---------- result ---------- */

  async function drawResult(keeper, scene, thing) {
    const canvas = $('card');
    const parts = LEADS.map((lead, i) => ({ lead, text: state.wish[i] })).filter((p) => p.text);
    const result = state.result = { keeper, file: null };
    resetActions();
    canvas.setAttribute('aria-label', `${state.name}’s wish. ${parts.map((p) => `${p.lead} ${p.text}`).join(' ')}`);
    result.drawn = wishCard.draw(canvas, { id: keeper.id, scene, thing, name: state.name, parts });
    // The file is made ahead of time: phones only open the share menu straight after a tap.
    result.ready = result.drawn.then(() => makeFile(result));
    result.ready.catch(() => {});
    await result.drawn;
  }

  async function makeFile(result) {
    const blob = await new Promise((ok, no) => $('card').toBlob((b) => (b ? ok(b) : no(new Error('empty'))), 'image/png'));
    const file = ['my-2027-wish', slug(state.name)].filter(Boolean).join('-') + '.png';
    result.file = new File([blob], file, { type: 'image/png' });
    return result.file;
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

  // A website can't open Instagram's Story editor itself. On a phone, the share menu gets the picture there
  // in two taps. Elsewhere the main button saves the picture.
  const onPhone = window.matchMedia('(pointer: coarse)').matches;
  const inApp = /Instagram|FBAN|FBAV|musical_ly|TikTok|Line\//i.test(navigator.userAgent);
  const canShareFiles = onPhone && (() => {
    try { return !!navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] }); } catch { return false; }
  })();
  const SHARE = canShareFiles ? 'Share to Story' : 'Save image';
  const SHARE_HINT = 'Pick Instagram, then Story';

  function resetActions() {
    clearTimeout(revertTimer);
    setLabel($('share'), SHARE);
    setLabel($('save'), 'Save image');
    setLabel($('invite'), 'Invite a friend');
    $('save').hidden = !canShareFiles;
    $('share-note').textContent = SHARE_HINT;
    $('share-note').hidden = !canShareFiles;
    $('copy-fallback').hidden = $('save-error').hidden = true;
  }

  // Letters and digits only, so the file name is safe everywhere.
  function slug(text) {
    return String(text).normalize('NFKD').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').toLowerCase();
  }

  async function saveImage(btn) {
    if (btn.getAttribute('aria-busy') === 'true' || !state.result) return;
    btn.setAttribute('aria-busy', 'true');
    $('save-error').hidden = true;
    try {
      const file = state.result.file || await state.result.ready.catch(() => makeFile(state.result));
      if (inApp) { await holdToSave(file); btn.removeAttribute('aria-busy'); return; }
      const url = URL.createObjectURL(file);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      setLabel(btn, 'Image saved', true);
      sfx('save');
      announce('Image saved.');
      clearTimeout(revertTimer);
      revertTimer = setTimeout(() => setLabel(btn, 'Save image'), 2500);
    } catch (err) {
      sfx('error');
      $('save-error').hidden = false;
    }
    btn.removeAttribute('aria-busy');
  }

  async function holdToSave(file) {
    const src = await new Promise((ok, no) => {
      const reader = new FileReader();
      reader.onload = () => ok(reader.result); reader.onerror = no;
      reader.readAsDataURL(file);
    });
    $('hold-img').src = src;
    sfx('open');
    $('hold').showModal();
  }

  async function shareWish() {
    if (!state.result) return;
    if (!canShareFiles) { saveImage($('share')); return; }
    sfx('select');
    if (!state.result.file) {               // still being made: show it, then ask for another tap
      setLabel($('share'), 'One moment…');
      try { await state.result.ready; } catch { try { await makeFile(state.result); } catch { $('save-error').hidden = false; } }
      setLabel($('share'), SHARE);
      if (!navigator.userActivation?.isActive) return;
    }
    // Copy the invite link first, ready for a link sticker. It isn't waited for, so the menu opens at once.
    navigator.clipboard?.writeText(inviteLink()).then(() => { $('share-note').textContent = 'Link copied. Add it with a link sticker.'; }, () => {});
    try {
      await navigator.share({ files: [state.result.file] });
    } catch (err) {
      if (err && err.name !== 'AbortError') saveImage($('save'));      // closed the menu: nothing to do
    }
  }

  function inviteLink() {
    // ROOT is wherever the site is served from, so links work locally and on GitHub Pages.
    const url = new URL(state.result.keeper.id + '/', ROOT);
    url.searchParams.set('from', state.name);
    return url.href;
  }

  async function invite() {
    if (!state.result) return;
    sfx('select');
    const url = inviteLink();
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Make a Christmas Wish', text: 'I made a wish for 2027. What’s yours?', url });
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;   // closed the share sheet
      }
    }
    copyLink(url);
  }

  async function copyLink(url) {
    const btn = $('invite');
    // The tick shows straight away; it reverts if the clipboard says no.
    setLabel(btn, 'Link copied', true);
    clearTimeout(revertTimer);
    try {
      await navigator.clipboard.writeText(url);
      announce('Link copied. Paste it to a friend.');
      revertTimer = setTimeout(() => setLabel(btn, 'Invite a friend'), 2500);
    } catch (err) {
      setLabel(btn, 'Invite a friend');
      const field = $('copy-field');
      field.value = url;
      $('copy-fallback').hidden = false;
      field.focus();
      field.select();
    }
  }

  const focusStart = () => document.querySelector('#start-form button').focus({ preventScroll: true });

  async function playAgain() {
    sfx('select');
    show('welcome');
    focusStart();
  }

  /* ---------- game controls: D-pad, A, B, keyboard ---------- */

  let cursorEl = null;

  function activeRoot() {
    return document.querySelector('dialog[open]') || document.querySelector('.screen:not([hidden])');
  }

  // Everything the player can land on in the current screen, in reading order.
  function targets() {
    return [...activeRoot().querySelectorAll('button, input, textarea')]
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
      if (el.matches('input[type="text"], textarea')) el.form?.requestSubmit();
      else el.click();
      return;
    }
    const primary = activeRoot().querySelector('[data-primary]');
    if (primary && !primary.disabled && primary.offsetParent !== null) primary.click();
    else move(1);
  }

  // B: go back, or close the jukebox.
  function pressB() {
    const box = document.querySelector('dialog[open]');
    if (box) { box.close(); return; }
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
      const typing = t.matches('input[type="text"], textarea');
      if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !typing && !t.matches('input[type="radio"]')
          && (t === document.body || t.matches('button'))) {
        e.preventDefault();
        move(e.key === 'ArrowUp' ? -1 : 1);
        flash(document.querySelector(e.key === 'ArrowUp' ? '.dpad-up' : '.dpad-down'));
      } else if (e.key === 'Escape' && !document.querySelector('dialog[open]') && !typing && !$('quiz').hidden) {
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

  initStory();
  initWelcome();
  initProfile();
  initWish();
  initControls();
  initAudio();
  $('back').addEventListener('click', goBack);
  $('again').addEventListener('click', playAgain);
  $('share').addEventListener('click', shareWish);
  $('save').addEventListener('click', () => saveImage($('save')));
  $('hold-close').addEventListener('click', () => $('hold').close());
  $('invite').addEventListener('click', invite);
  $('copy-field').addEventListener('focus', (e) => e.target.select());
  window.XMAS.app = { score, cleanName };
})();
