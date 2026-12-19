/* Chiptune carols and game sounds, made live with Web Audio. No audio files.
   All four melodies are traditional and in the public domain; the arrangements are ours. */
(function () {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  const store = {
    get(k) { try { return localStorage.getItem('xmas-' + k); } catch { return null; } },
    set(k, v) { try { localStorage.setItem('xmas-' + k, v); } catch { /* private mode */ } },
  };

  /* ---------- notes ---------- */

  const SEMI = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
  function hz(name) {
    const m = /^([A-G]#?)(\d)$/.exec(name);
    const midi = SEMI[m[1]] + (Number(m[2]) + 1) * 12;
    return 440 * 2 ** ((midi - 69) / 12);
  }

  // "E5:2 E5:2 | E5:4 R:2" → [{f, d}] with d in eighth notes.
  function melody(text) {
    return text.replace(/\|/g, ' ').trim().split(/\s+/).map((tok) => {
      const [n, d] = tok.split(':');
      return { f: n === 'R' ? 0 : hz(n), d: Number(d) };
    });
  }

  // Root–fifth bass, one chord per bar; "G2/C3" splits a bar between two chords.
  const BASS = {
    '4/4': { full: [[0, 0, 2], [0, 7, 2], [0, 0, 2], [0, 7, 2]], split: [[0, 0, 2], [0, 7, 2], [1, 0, 2], [1, 7, 2]] },
    '3/4': { full: [[0, 0, 2], [0, 7, 2], [0, 7, 2]], split: [[0, 0, 2], [1, 0, 2], [1, 7, 2]] },
    '6/8': { full: [[0, 0, 3], [0, 7, 3]], split: [[0, 0, 3], [1, 0, 3]] },
  };
  function bass(chords, meter) {
    return chords.trim().split(/\s+/).flatMap((chord) => {
      const roots = chord.split('/');
      const shape = roots.length > 1 ? BASS[meter].split : BASS[meter].full;
      return shape.map(([r, semis, d]) => ({ f: hz(roots[r]) * 2 ** (semis / 12), d }));
    });
  }

  const SONGS = [
    {
      id: 'jingle', title: 'Jingle Bells', unit: 60 / 160 / 2, voice: 'pulse25', drums: true, bar: 8,
      lead: melody(`E5:2 E5:2 E5:4 | E5:2 E5:2 E5:4 | E5:2 G5:2 C5:3 D5:1 | E5:8 |
                    F5:2 F5:2 F5:3 F5:1 | F5:2 E5:2 E5:2 E5:1 E5:1 | E5:2 D5:2 D5:2 E5:2 | D5:4 G5:4 |
                    E5:2 E5:2 E5:4 | E5:2 E5:2 E5:4 | E5:2 G5:2 C5:3 D5:1 | E5:8 |
                    F5:2 F5:2 F5:2 F5:2 | F5:2 E5:2 E5:2 E5:1 E5:1 | G5:2 G5:2 F5:2 D5:2 | C5:8`),
      bass: bass('C3 C3 C3 C3 F2 C3 G2 G2 C3 C3 C3 C3 F2 C3 G2 C3', '4/4'),
    },
    {
      id: 'deck', title: 'Deck the Halls', unit: 60 / 132 / 2, voice: 'pulse50', drums: true, bar: 8,
      lead: melody(`G5:3 F5:1 E5:2 D5:2 | C5:2 D5:2 E5:2 C5:2 | D5:1 E5:1 F5:1 D5:1 E5:3 D5:1 | C5:2 B4:2 C5:4 |
                    G5:3 F5:1 E5:2 D5:2 | C5:2 D5:2 E5:2 C5:2 | D5:1 E5:1 F5:1 D5:1 E5:3 D5:1 | C5:2 B4:2 C5:4 |
                    D5:3 E5:1 F5:2 D5:2 | E5:3 F5:1 G5:2 D5:2 | E5:1 F#5:1 G5:2 A5:1 B5:1 C6:2 | B5:2 A5:2 G5:4 |
                    G5:3 F5:1 E5:2 D5:2 | C5:2 D5:2 E5:2 C5:2 | A5:1 A5:1 A5:1 A5:1 G5:3 F5:1 | E5:2 D5:2 C5:4`),
      bass: bass('C3 C3 G2 G2/C3 C3 C3 G2 G2/C3 G2 C3 G2 D3/G2 C3 C3 F2 G2/C3', '4/4'),
    },
    {
      id: 'wish', title: 'We Wish You a Merry Christmas', unit: 60 / 176 / 2, voice: 'pulse25', drums: true, bar: 6,
      lead: melody(`G5:2 G5:1 A5:1 G5:1 F#5:1 | E5:2 E5:2 E5:2 | A5:2 A5:1 B5:1 A5:1 G5:1 | F#5:2 D5:2 D5:2 |
                    B5:2 B5:1 C6:1 B5:1 A5:1 | G5:2 E5:2 D5:1 D5:1 | E5:2 A5:2 F#5:2 | G5:4 D5:2`),
      bass: bass('G2 C3 A2 D3 B2 E3 C3/D3 G2', '3/4'),
    },
    {
      id: 'silent', title: 'Silent Night', unit: 0.3, voice: 'triangle', drums: false, bar: 6,
      lead: melody(`G5:3 A5:1 G5:2 | E5:6 | G5:3 A5:1 G5:2 | E5:6 | D6:4 D6:2 | B5:6 | C6:4 C6:2 | G5:6 |
                    A5:4 A5:2 | C6:3 B5:1 A5:2 | G5:3 A5:1 G5:2 | E5:6 | A5:4 A5:2 | C6:3 B5:1 A5:2 | G5:3 A5:1 G5:2 | E5:6 |
                    D6:4 D6:2 | F6:3 D6:1 B5:2 | C6:6 | E6:6 | C6:3 G5:1 E5:2 | G5:3 F5:1 D5:2 | C5:6 | R:6`),
      bass: bass('C3 C3 C3 C3 G2 G2 C3 C3 F2 F2 C3 C3 F2 F2 C3 C3 G2 G2 C3 C3 C3 G2 C3 C3', '6/8'),
    },
  ];

  /* ---------- engine ---------- */

  let ctx = null;
  let master, musicBus, sfxBus, noiseBuf;
  const waves = {};

  function pulse(duty) {
    const n = 48;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    return ctx.createPeriodicWave(real, imag);
  }

  // Create (or wake) the audio context. Call from a tap or key press.
  function unlock() {
    if (!Ctx) return false;
    if (!ctx) {
      ctx = new Ctx();
      master = ctx.createGain();
      master.gain.value = 0.8;
      master.connect(ctx.destination);
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.55;
      musicBus.connect(master);
      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.6;
      sfxBus.connect(master);
      waves.pulse25 = pulse(0.25);
      waves.pulse50 = pulse(0.5);
      waves.pulse12 = pulse(0.125);
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
    return true;
  }

  function tone(dest, wave, f, t, dur, vol, glideTo) {
    const o = ctx.createOscillator();
    if (wave === 'triangle' || wave === 'sine') o.type = wave;
    else o.setPeriodicWave(waves[wave]);
    o.frequency.setValueAtTime(f, t);
    if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, t + dur);
    const g = ctx.createGain();
    const gate = Math.max(0.03, dur * 0.88);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.006);
    g.gain.setTargetAtTime(vol * 0.6, t + 0.03, 0.12);
    g.gain.setValueAtTime(vol * 0.6, t + gate - 0.012);
    g.gain.linearRampToValueAtTime(0, t + gate);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + gate + 0.02);
  }

  function noise(dest, t, dur, vol, type, freq) {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(dest);
    src.start(t, Math.random() * 0.5);
    src.stop(t + dur + 0.02);
  }

  /* ---------- music ---------- */

  const music = { song: null, timer: 0, tracks: [], bus: null, playing: false };
  const listeners = new Set();
  const emit = () => listeners.forEach((fn) => fn());

  let songId = store.get('song');
  if (!SONGS.some((s) => s.id === songId)) songId = SONGS[0].id;

  function schedule() {
    const until = ctx.currentTime + 0.2;
    const s = music.song;
    for (const tr of music.tracks) {
      while (tr.t < until) {
        const n = tr.notes[tr.i];
        const dur = n.d * s.unit;
        if (tr.kind === 'hat') noise(music.bus, tr.t, n.accent ? 0.07 : 0.04, n.accent ? 0.16 : 0.09, 'highpass', 7000);
        else if (n.f) tone(music.bus, tr.voice, n.f, tr.t, dur, tr.vol);
        tr.t += dur;
        tr.i = (tr.i + 1) % tr.notes.length;
      }
    }
  }

  function play(id) {
    if (!unlock()) return;
    stopMusic();
    const s = SONGS.find((x) => x.id === id) || SONGS[0];
    songId = s.id;
    store.set('song', s.id);
    store.set('music', 'on');
    music.song = s;
    music.bus = ctx.createGain();
    music.bus.connect(musicBus);
    const t0 = ctx.currentTime + 0.06;
    const beats = s.lead.reduce((sum, n) => sum + n.d, 0);
    music.tracks = [
      { notes: s.lead, i: 0, t: t0, voice: s.voice, vol: s.voice === 'triangle' ? 0.3 : 0.11 },
      { notes: s.bass, i: 0, t: t0, voice: 'triangle', vol: 0.26 },
    ];
    if (s.drums) {
      const hats = Array.from({ length: beats / 2 }, (_, k) => ({ d: 2, accent: (k * 2) % s.bar === 0 }));
      music.tracks.push({ notes: hats, i: 0, t: t0, kind: 'hat' });
    }
    music.playing = true;
    schedule();
    music.timer = setInterval(schedule, 50);
    emit();
  }

  function stopMusic() {
    clearInterval(music.timer);
    if (music.bus) {
      const bus = music.bus;
      bus.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
      setTimeout(() => bus.disconnect(), 400);
      music.bus = null;
    }
    music.playing = false;
  }

  function pause() {
    if (!music.playing) return;
    stopMusic();
    store.set('music', 'off');
    emit();
  }

  // Never play while the tab is hidden; carry on where it was when it comes back.
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend();
    else ctx.resume();
  });

  /* ---------- sound effects ---------- */

  let sfxOn = store.get('sfx') !== 'off';

  function seq(notes, { wave = 'pulse25', vol = 0.16, at = 0 } = {}) {
    let t = ctx.currentTime + 0.005 + at;
    for (const [f, d] of notes) {
      if (f) tone(sfxBus, wave, f, t, d, vol);
      t += d;
    }
  }

  const SFX = {
    move: () => seq([[1047, 0.035]], { vol: 0.09 }),
    type: () => seq([[620 + Math.random() * 90, 0.02]], { vol: 0.035 }),                 // the narrator's letters
    select: () => seq([[784, 0.05], [1175, 0.09]]),
    back: () => seq([[784, 0.05], [523, 0.09]]),
    start: () => seq([[988, 0.07], [1319, 0.34]]),                       // coin
    next: () => seq([[1047, 0.04], [1319, 0.04], [1568, 0.07]], { vol: 0.12 }),
    error: () => seq([[147, 0.09], [110, 0.18]], { wave: 'pulse50', vol: 0.14 }),
    rattle: () => noise(sfxBus, ctx.currentTime, 0.07, 0.22, 'bandpass', 1600 + Math.random() * 500),
    pop: () => {
      noise(sfxBus, ctx.currentTime, 0.12, 0.3, 'bandpass', 2400);
      tone(sfxBus, 'pulse50', 260, ctx.currentTime, 0.2, 0.14, 1300);
    },
    fanfare: () => seq([[523, 0.09], [659, 0.09], [784, 0.09], [1047, 0.12], [0, 0.04], [784, 0.08], [1047, 0.42]]),
    sparkle: () => seq([[2093, 0.05], [2637, 0.05], [3136, 0.05], [2637, 0.05], [3136, 0.05], [4186, 0.16]], { vol: 0.07, at: 0.9 }),
    save: () => {
      noise(sfxBus, ctx.currentTime, 0.05, 0.25, 'highpass', 3000);
      seq([[1319, 0.06], [1760, 0.14]], { at: 0.07 });
    },
    open: () => seq([[659, 0.045], [880, 0.045], [1319, 0.08]], { vol: 0.12 }),
    close: () => seq([[1319, 0.045], [880, 0.045], [659, 0.08]], { vol: 0.12 }),
  };

  function sfx(name) {
    if (!sfxOn || !SFX[name] || !unlock()) return;
    SFX[name]();
  }

  window.XMAS = window.XMAS || {};
  window.XMAS.audio = {
    songs: SONGS.map(({ id, title }) => ({ id, title })),
    unlock,
    sfx,
    play,
    pause,
    get playing() { return music.playing; },
    get songId() { return songId; },
    get songTitle() { return (SONGS.find((s) => s.id === songId) || SONGS[0]).title; },
    get musicWanted() { return store.get('music') !== 'off'; },
    get sfxOn() { return sfxOn; },
    setSfx(on) { sfxOn = !!on; store.set('sfx', on ? 'on' : 'off'); },
    onChange(fn) { listeners.add(fn); },
    _data: SONGS,
  };
})();
