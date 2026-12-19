/* The 3D stage: a real-looking arcade machine in the snow. The pixel game runs on its screen.

   Text stays HTML. When the camera is docked, 1 world unit = 100 CSS px on the screen's plane,
   so the HTML display sits exactly on the 3D screen and is never tilted or scaled.
   If anything here fails, html.is-3d is removed and the flat cabinet in style.css takes over. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Prize, VIEW_AZ, CARD_W, CARD_H } from './prize.js';

const html = document.documentElement;
const $ = (s) => document.querySelector(s);
const ROOT = window.XMAS.ROOT;

const C = { green: '#14573A', red: '#C8322B', cream: '#F6EBCF', pink: '#F39AB0', mustard: '#E9A93A', ink: '#1E1A17', screen: '#0E2C21' };
const BULBS = ['#FF3B2E', '#FFB02E', '#FF7FA3', '#FFE9B8', '#FF3B2E', '#FFB02E'];
const FOV = 30;
const TILT = THREE.MathUtils.degToRad(50);      // control deck angle from flat
const DOCK_MS = 1500;

const clamp = THREE.MathUtils.clamp;
const lerp = THREE.MathUtils.lerp;
const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));

/* ---------- small builders ---------- */

// Same numbers every time, so the snow and gifts never change between visits.
function seeded(seed) {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = Math.round(w); c.height = Math.round(h);
  const ctx = c.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  draw(ctx, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function roundedPoly(points, r) {
  const n = points.length;
  const s = new THREE.Shape();
  points.forEach((p, i) => {
    const a = new THREE.Vector2(...points[(i + n - 1) % n]);
    const b = new THREE.Vector2(...p);
    const c = new THREE.Vector2(...points[(i + 1) % n]);
    const ra = Math.min(r, a.distanceTo(b) / 2.2), rc = Math.min(r, c.distanceTo(b) / 2.2);
    const from = b.clone().add(a.sub(b).setLength(ra));
    const to = b.clone().add(c.sub(b).setLength(rc));
    if (i === 0) s.moveTo(from.x, from.y); else s.lineTo(from.x, from.y);
    s.quadraticCurveTo(b.x, b.y, to.x, to.y);
  });
  s.closePath();
  return s;
}

function rectPath(Type, w, h, r) {
  const p = new Type();
  const x = -w / 2, y = -h / 2;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y);
  return p;
}

function disc(r, depth, bevel) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r - bevel, 0, Math.PI * 2);
  return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 5, curveSegments: 40 });
}

const plastic = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.12, ...o });

/* ---------- the stage ---------- */

class Stage {
  constructor(images) {
    this.images = images;
    const canvas = document.createElement('canvas');
    canvas.id = 'scene';
    canvas.setAttribute('aria-hidden', 'true');
    document.body.prepend(canvas);
    this.canvas = canvas;

    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.15;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.shadowMap.autoUpdate = false;             // nothing big moves, so one shadow pass is enough

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#0A1D1C');
    this.scene.fog = new THREE.Fog('#0A1D1C', 22, 62);
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 120);
    this.view = 'home';                          // home = the machine, dock = its screen, gift, card
    this.t = 1;                                  // how far the camera has moved from this.from to the view
    this.orbit = { x: 0, y: 0, tx: 0, ty: 0 };
    this.progress = 0;
    this.glow = BULBS.map(() => 0);
    this.awake = 0;

    this.makeGlowTexture();
    this.makeEnvironment();
    this.makeLights();
    this.makeWorld();
    this.prize = new Prize(this);
    this.layout();
    this.bind();
    this.setScreen(html.dataset.screen || 'welcome', true);
    r.setAnimationLoop((ms) => this.frame(ms));
  }

  makeGlowTexture() {
    this.glowTex = canvasTexture(128, 128, (g) => {
      const d = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.25, 'rgba(255,255,255,.35)'); d.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = d; g.fillRect(0, 0, 128, 128);
    });
  }

  halo(color, size, opacity) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowTex, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    s.scale.setScalar(size);
    return s;
  }

  // What the glossy plastic reflects: a dark room with a few soft lamps.
  makeEnvironment() {
    const env = new THREE.Scene();
    env.add(new THREE.Mesh(new THREE.BoxGeometry(40, 24, 40), new THREE.MeshBasicMaterial({ color: '#16302F', side: THREE.BackSide })));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: '#4E626E' }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -8; env.add(floor);
    const lamp = (w, h, x, y, z, color, power) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    };
    lamp(5, 14, -15, 4, 8, '#FFE2BC', 9);
    lamp(3, 12, 16, 3, 6, '#BFD9FF', 6);
    lamp(10, 2, 0, 11, 8, '#FFF1DD', 2.2);
    for (let i = 0; i < 7; i++) lamp(0.8, 0.8, -12 + i * 4, -1 + (i % 3) * 2, 17, BULBS[i % 6], 14);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(env, 0.02).texture;
    this.scene.environmentIntensity = 0.55;
    pm.dispose();
  }

  makeLights() {
    const key = this.key = new THREE.SpotLight('#FFDDB0', 1250, 0, 0.62, 0.7, 2);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.radius = 7;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    key.shadow.camera.near = 5; key.shadow.camera.far = 45;
    const rim = new THREE.DirectionalLight('#8FB8FF', 1.6);
    rim.position.set(10, 12, -12);
    this.scene.add(key, key.target, rim, new THREE.HemisphereLight('#7FA3B8', '#1B2A28', 0.7));
    this.screenLight = new THREE.PointLight('#8FE0B5', 2.5, 7, 2);
    this.signLight = new THREE.PointLight('#FFC978', 5, 10, 2);
    this.scene.add(this.screenLight, this.signLight);
  }

  /* ---------- snow, trees, gifts ---------- */

  makeWorld() {
    const rnd = seeded(2412);
    const snowMat = this.snowMat = new THREE.MeshStandardMaterial({ color: '#B9CCDD', roughness: 0.95, envMapIntensity: 0.6 });

    const height = (x, z) => {
      const near = clamp((Math.hypot(x, z + 0.8) - 4) / 8, 0, 1);       // flat where the machine stands
      return near * (Math.sin(x * 0.32 + 1) * 0.55 + Math.cos(z * 0.27 - x * 0.12) * 0.6 + 0.35)
        + Math.sin(x * 1.7 + z * 1.1) * 0.035 + Math.sin(x * 3.1 - z * 2.3) * 0.018;
    };
    const ground = new THREE.PlaneGeometry(90, 70, 180, 140);
    ground.rotateX(-Math.PI / 2);
    const p = ground.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    ground.computeVertexNormals();
    const g = new THREE.Mesh(ground, snowMat);
    g.receiveShadow = true;
    this.scene.add(g);

    // Trees: thousands of thin needles instead of smooth cones, so they read as real.
    const needle = new THREE.ConeGeometry(0.05, 1, 3, 1, true);
    needle.translate(0, 0.5, 0);
    const trees = [[-7.2, -8, 9.5], [7.6, -10, 11.5], [-13.5, -15, 13], [13.8, -17, 14], [1.5, -19, 13]];
    const per = 4200;
    const needles = new THREE.InstancedMesh(needle, new THREE.MeshStandardMaterial({ roughness: 0.85 }), trees.length * per);
    const lightsN = 46;
    const baubles = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), trees.length * lightsN);
    const m = new THREE.Object3D(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
    trees.forEach(([tx, tz, th], ti) => {
      const ty = height(tx, tz) - 0.2;
      for (let i = 0; i < per; i++) {
        const k = Math.pow(rnd(), 0.75);                                // more needles low down
        const y = th * (1 - k) ;
        const layer = 0.72 + 0.28 * (1 - ((y * 0.9) % 1));              // stepped branches
        const rad = th * 0.3 * k * layer;
        const a = rnd() * Math.PI * 2;
        const inner = 0.35 + rnd() * 0.55;
        m.position.set(tx + Math.cos(a) * rad * inner, ty + 0.7 + y, tz + Math.sin(a) * rad * inner);
        dir.set(Math.cos(a), -0.12 + rnd() * 0.5, Math.sin(a)).normalize();
        m.quaternion.setFromUnitVectors(up, dir);
        const len = (rad * (1 - inner) + 0.3) * (0.55 + rnd() * 0.45);
        m.scale.set(0.95, len, 0.95);
        m.updateMatrix();
        needles.setMatrixAt(ti * per + i, m.matrix);
        const snowy = rnd() < 0.16;
        col.set(snowy ? '#C9D8E0' : '#1D5A41').multiplyScalar(snowy ? 1 : 0.6 + rnd() * 0.7);
        needles.setColorAt(ti * per + i, col);
      }
      for (let i = 0; i < lightsN; i++) {
        const k = (i + 0.5) / lightsN, y = th * (1 - k), a = i * 2.4, rad = th * 0.33 * k;
        m.position.set(tx + Math.cos(a) * rad, ty + 0.7 + y, tz + Math.sin(a) * rad);
        m.quaternion.identity(); m.scale.setScalar(1); m.updateMatrix();
        baubles.setMatrixAt(ti * lightsN + i, m.matrix);
        baubles.setColorAt(ti * lightsN + i, col.set(BULBS[i % 4]));
      }
      const h = this.halo('#FFB75E', th * 1.1, 0.1);
      h.position.set(tx, ty + th * 0.45, tz + 1);
      this.scene.add(h);
    });
    this.scene.add(needles, baubles);

    // Gifts around the machine.
    this.gift(1.5, 1.15, 1.4, -3.15, 1.0, 0.35, C.mustard, C.red, 0);
    this.gift(1.05, 0.8, 1.0, -3.05, 0.95, -0.25, C.cream, C.green, 1.15);
    this.gift(1.25, 1.6, 1.2, 3.2, 0.6, -0.4, C.green, C.cream, 0);
    this.gift(1.0, 0.75, 0.95, 2.95, 2.1, 0.5, C.pink, C.red, 0);

    // Falling snow.
    const n = this.flakeN = 420;
    const pos = new Float32Array(n * 3);
    this.flakeV = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 26; pos[i * 3 + 1] = rnd() * 16; pos[i * 3 + 2] = -12 + rnd() * 24;
      this.flakeV[i] = 0.5 + rnd() * 0.7;
    }
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    this.flakes = new THREE.Points(fg, new THREE.PointsMaterial({ map: this.glowTex, size: 0.24, color: '#EAF4FF', transparent: true, opacity: 0.85, depthWrite: false }));
    this.flakes.frustumCulled = false;
    this.scene.add(this.flakes);
  }

  gift(w, h, d, x, z, ry, color, ribbon, y) {
    const g = new THREE.Group();
    const add = (geo, mat, px, py, pz) => {
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(px, py, pz); mesh.castShadow = mesh.receiveShadow = true; g.add(mesh); return mesh;
    };
    const paper = plastic(color, { roughness: 0.55, clearcoat: 0.35 });
    const satin = new THREE.MeshPhysicalMaterial({ color: ribbon, roughness: 0.32, sheen: 1, sheenColor: new THREE.Color('#FFFFFF'), sheenRoughness: 0.4 });
    const lid = 0.26;
    add(new RoundedBoxGeometry(w, h, d, 3, 0.05), paper, 0, h / 2, 0);
    add(new RoundedBoxGeometry(w + 0.12, lid, d + 0.12, 3, 0.05), paper, 0, h - lid / 2 + 0.03, 0);
    add(new THREE.BoxGeometry(0.2, h, d + 0.02), satin, 0, h / 2, 0);
    add(new THREE.BoxGeometry(w + 0.02, h, 0.2), satin, 0, h / 2, 0);
    add(new THREE.BoxGeometry(0.21, lid + 0.02, d + 0.14), satin, 0, h - lid / 2 + 0.035, 0);
    add(new THREE.BoxGeometry(w + 0.14, lid + 0.02, 0.21), satin, 0, h - lid / 2 + 0.035, 0);
    [-1, 1].forEach((s) => {
      const loop = add(new THREE.TorusGeometry(0.2, 0.06, 10, 28), satin, s * 0.2, h + 0.17, 0);
      loop.scale.set(1.1, 0.75, 1.7); loop.rotation.z = s * 0.35;
    });
    add(new THREE.SphereGeometry(0.1, 14, 10), satin, 0, h + 0.1, 0);
    g.position.set(x, y, z); g.rotation.y = ry;
    this.scene.add(g);
    return g;
  }

  /* ---------- sizes ---------- */

  layout() {
    const vw = this.vw = html.clientWidth, vh = this.vh = window.innerHeight;
    this.renderer.setSize(vw, vh, false);
    this.camera.aspect = vw / vh;

    // Everything below is in CSS px, measured in the docked view.
    const sw = Math.min(vw - 36, 440);
    const deck = clamp(vh * 0.185, 124, 160);
    const bulbs = vh < 700 ? 34 : 40, sign = clamp(vh * 0.085, 44, 72);
    const top = sign + bulbs + 10;
    const sh = Math.max(260, Math.round(vh - top - deck - 22));
    this.rect = { x: Math.round((vw - sw) / 2), y: Math.round(top), w: sw, h: sh };
    const st = html.style;
    st.setProperty('--sx', this.rect.x + 'px'); st.setProperty('--sy', this.rect.y + 'px');
    st.setProperty('--sw', sw + 'px'); st.setProperty('--sh', sh + 'px');

    this.buildCabinet({ sw: sw / 100, sh: sh / 100, deck: deck / 100, bulbs: bulbs / 100, sign: sign / 100 });

    // Docked camera: straight on, 100 px per unit at the screen.
    const cy = this.dim.screenY - (vh / 2 - (top + sh / 2)) / 100;
    this.dock = { pos: new THREE.Vector3(0, cy, vh / 100 / 2 / tan), look: new THREE.Vector3(0, cy, 0) };
    this.placeButtons();
    this.frameWelcome();
    this.framePrize();
    this.renderer.shadowMap.needsUpdate = true;
    this.wake(400);
  }

  // Fit the gift, then the card, in the space above their buttons.
  framePrize() {
    const { vw, vh } = this;
    const pose = (panel, w, h, x, y, z, el, topBar) => {
      const r = $(panel).getBoundingClientRect();
      if (!r.height) return null;
      const bottom = r.top - 8;
      // The music and sound buttons sit in the corner: keep clear of them, above or beside.
      const above = { x: 10, w: vw - 20, y: topBar, h: bottom - topBar };
      const beside = { x: 10, w: vw - 74, y: 10, h: bottom - 10 };
      const size = (b) => Math.min(b.w / w, b.h / h);
      const b = size(above) >= size(beside) || vw > 700 ? above : beside;
      const dist = vh / Math.min(size(b), 190) / 2 / tan;
      const look = new THREE.Vector3(x, y, z);
      return {
        look, dock: 0,
        pos: new THREE.Vector3(x + Math.sin(VIEW_AZ) * Math.cos(el) * dist, y + Math.sin(el) * dist, z + Math.cos(VIEW_AZ) * Math.cos(el) * dist),
        ox: vw / 2 - (b.x + b.w / 2), oy: vh / 2 - (b.y + b.h / 2),
      };
    };
    const g = this.prize.group.position, c = this.prize.cardHome;
    this.giftPose = pose('#reveal .panel', 3.35, 4.9, g.x, 2.2, g.z, 0.12, 16) || this.giftPose;
    this.cardPose = pose('#result .actions', CARD_W + 0.12, CARD_H + 0.12, c.x, c.y, c.z, 0, 70) || this.cardPose;
  }

  // Put the whole machine in the space the form leaves free.
  frameWelcome() {
    const wide = this.vw >= 900;
    const form = $('#start-form').getBoundingClientRect();
    const banner = $('#challenge').getBoundingClientRect();
    const top = banner.height && !wide ? banner.bottom + 6 : 12;
    const bottom = wide || !form.height ? this.vh - 36 : form.top + 10;   // the snow runs under the form
    if (!form.height && this.home) return;                                // not on the welcome screen: keep the last framing
    const h = this.dim.top + 0.75;
    const px = Math.max(220, bottom - top) / h;                           // CSS px per unit
    this.home = {
      dist: this.vh / px / 2 / tan,
      look: new THREE.Vector3(0, h / 2 - 0.2, -0.4),
      ox: this.vw / 2 - (wide ? this.vw * 0.66 : this.vw / 2),
      oy: this.vh / 2 - (top + bottom) / 2,
    };
  }

  /* ---------- the machine ---------- */

  buildCabinet({ sw, sh, deck, bulbs, sign }) {
    if (this.cab) {
      this.scene.remove(this.cab);
      this.cab.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } });
    }
    const cab = this.cab = new THREE.Group();
    this.scene.add(cab);
    const add = (geo, mat, x = 0, y = 0, z = 0, parent = cab) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
    };

    const W = sw + 0.26;                         // inside width
    const base = 2.7;                            // height of the deck's front edge
    const L = deck * 1.02;
    const backY = base + L * Math.sin(TILT);     // where deck meets bezel
    const screenB = backY + 0.12, screenY = screenB + sh / 2, screenT = screenB + sh;
    const signB = screenT + bulbs, top = signB + sign + 0.06;
    const frontZ = 0.06 + L * Math.cos(TILT);
    const signZ = 0.42, backZ = -2.5;
    this.dim = { W, sw, sh, screenY, screenT, signB, top, frontZ };

    const red = plastic('#B3211C');
    const dark = plastic('#1C1816', { roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.35 });
    const green = new THREE.MeshStandardMaterial({ color: '#0B4A30', roughness: 0.62, envMapIntensity: 0.7 });
    const gold = new THREE.MeshStandardMaterial({ color: '#E2A23A', metalness: 1, roughness: 0.24 });

    // Sides: one profile, rounded, with gold trim along the edge.
    const profile = roundedPoly([
      [backZ, 0.06], [frontZ - 0.35, 0.06], [frontZ - 0.35, base - 0.42], [frontZ + 0.16, base - 0.02], [frontZ + 0.1, base + 0.18],
      [0.42, backY + 0.22], [0.26, screenT - 0.2], [signZ + 0.14, signB - 0.02], [signZ + 0.14, top], [backZ + 0.3, top], [backZ, top - 0.5],
    ], 0.2);
    const sideGeo = new THREE.ExtrudeGeometry(profile, { depth: 0.12, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3, curveSegments: 8 });
    const edge = new THREE.CatmullRomCurve3(profile.getSpacedPoints(260).slice(0, -1).map((q) => new THREE.Vector3(0, q.y, q.x)), true);
    const trim = new THREE.TubeGeometry(edge, 420, 0.045, 8, true);
    const art = this.sideArt();
    [-1, 1].forEach((s) => {
      const m = add(sideGeo, red);
      m.rotation.y = -Math.PI / 2;               // profile x → world z
      m.scale.z = 1;
      m.position.x = s > 0 ? W / 2 + 0.15 : -W / 2 - 0.03;
      add(trim, gold, s * (W / 2 + 0.09), 0, 0);
      const a = add(new THREE.PlaneGeometry(2, 2), new THREE.MeshStandardMaterial({ map: art, transparent: true, roughness: 0.5 }), s * (W / 2 + 0.185), screenY - sh * 0.1, -1.15);
      a.rotation.y = s * Math.PI / 2; a.castShadow = false;
    });

    // Body between the sides.
    add(new THREE.BoxGeometry(W, top - 0.2, 2.1), red, 0, (top - 0.2) / 2 + 0.06, backZ + 1.15);
    add(new THREE.BoxGeometry(W, base - 0.3, frontZ + 0.25), red, 0, (base - 0.3) / 2 + 0.06, (frontZ - 1.15) / 2);
    add(new THREE.BoxGeometry(W, 0.26, frontZ + 0.3), dark, 0, 0.14, (frontZ - 1.08) / 2);
    add(new THREE.BoxGeometry(W, sign + 0.02, signZ + 1), dark, 0, signB + sign / 2 + 0.04, signZ / 2 - 0.5);

    // Coin door.
    const doorZ = frontZ - 0.45;
    add(new RoundedBoxGeometry(1.5, 1.45, 0.1, 3, 0.05), dark, 0, 1.2, doorZ + 0.03);
    add(new RoundedBoxGeometry(1.3, 1.25, 0.1, 3, 0.04), new THREE.MeshStandardMaterial({ color: '#4A4542', metalness: 0.9, roughness: 0.42 }), 0, 1.2, doorZ + 0.06);
    [-0.32, 0.32].forEach((x) => {
      add(new RoundedBoxGeometry(0.36, 0.5, 0.08, 3, 0.03), new THREE.MeshStandardMaterial({ color: '#FF3524', emissive: '#FF2A18', emissiveIntensity: 1.5, roughness: 0.3 }), x, 1.42, doorZ + 0.11);
      add(new THREE.BoxGeometry(0.05, 0.26, 0.02), new THREE.MeshBasicMaterial({ color: '#1A0504' }), x, 1.42, doorZ + 0.16);
      add(new RoundedBoxGeometry(0.36, 0.26, 0.06, 2, 0.02), dark, x, 0.9, doorZ + 0.11);
    });

    // Screen: the pixel picture, a frame with a rounded hole, and reflections on top.
    this.screenTex = this.makeScreenTexture(sw, sh);
    const pic = add(new THREE.ShapeGeometry(rectPath(THREE.Shape, sw + 0.02, sh + 0.02, 0.1)), new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false, fog: false }), 0, screenY, 0);
    const uv = pic.geometry.attributes.uv, pp = pic.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, pp.getX(i) / (sw + 0.02) + 0.5, pp.getY(i) / (sh + 0.02) + 0.5);
    pic.castShadow = pic.receiveShadow = false;
    const frame = rectPath(THREE.Shape, W, sh + 0.24, 0.02);
    frame.holes.push(rectPath(THREE.Path, sw + 0.05, sh + 0.05, 0.12));
    add(new THREE.ExtrudeGeometry(frame, { depth: 0.04, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.03, bevelSegments: 3 }), dark, 0, screenY, 0);
    const glass = this.glass = add(new THREE.PlaneGeometry(sw, sh), new THREE.MeshBasicMaterial({ map: this.makeSheen(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false }), 0, screenY, 0.02);
    glass.castShadow = glass.receiveShadow = false;

    // Under the sign: six real bulbs, one per question.
    const hood = add(new THREE.BoxGeometry(W, Math.hypot(bulbs, signZ) + 0.1, 0.06), green, 0, screenT + bulbs / 2 + 0.06, signZ / 2 - 0.16);
    hood.rotation.x = Math.atan2(signZ * 0.7, bulbs);
    this.bulbs = BULBS.map((color, i) => {
      const x = (i - 2.5) * Math.min(0.58, sw / 6.3);
      const g = new THREE.Group();
      g.position.set(x, screenT + bulbs * 0.62, 0.3);
      const sock = add(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 16), gold, 0, 0.1, 0, g);
      sock.castShadow = false;
      const pts = [[0, -0.2], [0.035, -0.17], [0.075, -0.09], [0.088, -0.01], [0.07, 0.05], [0.045, 0.08]].map((q) => new THREE.Vector2(...q));
      const mat = new THREE.MeshPhysicalMaterial({ color, emissive: color, emissiveIntensity: 0, roughness: 0.15, clearcoat: 1, toneMapped: false });
      const glassB = add(new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(14), 20), mat, 0, 0, 0, g);
      glassB.castShadow = false;
      const h = this.halo(color, 1.15, 0); h.position.set(0, -0.05, 0.06); g.add(h);
      cab.add(g);
      return { mat, halo: h, color: new THREE.Color(color) };
    });

    // Sign, lit from inside.
    const signTex = this.makeSign(W, sign);
    const signM = add(new RoundedBoxGeometry(W, sign, 0.1, 3, 0.03), dark, 0, signB + sign / 2 + 0.03, signZ + 0.04);
    signM.receiveShadow = false;
    const face = add(new THREE.PlaneGeometry(W - 0.06, sign - 0.06), new THREE.MeshBasicMaterial({ map: signTex, toneMapped: false }), 0, signB + sign / 2 + 0.03, signZ + 0.095);
    face.castShadow = face.receiveShadow = false;
    const halo = this.halo('#FF8A4A', 5.6, 0.13); halo.material.depthTest = false; halo.scale.y = 2.4; halo.position.set(0, signB + sign / 2, signZ + 0.2); cab.add(halo);
    this.signLight.position.set(0, signB + 0.1, signZ + 1.5);
    this.screenLight.position.set(0, screenB + 0.6, 1.6);

    // Snow settled on top.
    const rnd = seeded(7);
    for (let i = 0; i < 15; i++) {
      const s = add(new THREE.SphereGeometry(1, 20, 12), this.snowMat.clone(), (W + 0.1) * ((i % 5 + 0.5) / 5 - 0.5), top + 0.02, signZ - 0.35 - Math.floor(i / 5) * 0.85 + rnd() * 0.15);
      s.scale.set(0.6 + rnd() * 0.12, 0.15 + rnd() * 0.1, 0.66);
    }
    // Snow pushed up around the foot.
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const s = add(new THREE.SphereGeometry(1, 16, 10), this.snowMat.clone(), Math.cos(a) * (W / 2 + 0.2), -0.03, -0.9 + Math.sin(a) * 1.75);
      s.scale.set(0.6 + rnd() * 0.3, 0.14 + rnd() * 0.12, 0.5 + rnd() * 0.2);
    }

    this.buildDeck(add, { W, L, base, dark, green, gold, k: Math.min(1, sw / 3.5) });

    this.key.position.set(-7, top + 7, 13);
    this.key.target.position.set(0, top * 0.42, 0);
  }

  // Control deck. Local axes: x right, y up the slope, z out of the surface.
  buildDeck(add, { W, L, base, dark, green, gold, k }) {
    const d = this.deck = new THREE.Group();
    d.position.set(0, base + (L * Math.sin(TILT)) / 2, 0.06 + (L * Math.cos(TILT)) / 2);
    d.rotation.x = TILT - Math.PI / 2;
    this.cab.add(d);
    const put = (geo, mat, x, y, z, parent = d) => add(geo, mat, x, y, z, parent);
    put(new RoundedBoxGeometry(W, L + 0.1, 0.14, 3, 0.04), green, 0, 0, -0.07);

    const label = (text, color, size, w, h) => {
      const tex = canvasTexture(w * 400, h * 400, (g, cw, ch) => {
        g.font = `400 ${size * 4}px "Jersey 15"`; g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(text, cw / 2, ch / 2);
      });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
      return m;
    };

    const half = W / 2 - 0.1;
    this.keys = [];

    // D-pad
    const a = 0.2 * k, b = 0.585 * k, px = -half + b + 0.05;
    put(disc(0.68 * k, 0.01, 0.02), dark, px, 0, 0);
    const plus = new THREE.Shape();
    [[-a, -b], [a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a]]
      .forEach((q, i) => (i ? plus.lineTo(...q) : plus.moveTo(...q)));
    const pad = new THREE.Group(); pad.position.set(px, 0, 0.05); d.add(pad);
    put(new THREE.ExtrudeGeometry(plus, { depth: 0.1, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.035, bevelSegments: 4 }), plastic('#2A2421', { roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3 }), 0, 0, 0, pad);
    const arrow = new THREE.Shape(); arrow.moveTo(-0.085, -0.05); arrow.lineTo(0.085, -0.05); arrow.lineTo(0, 0.07); arrow.closePath();
    const dirs = { up: [0, 1], right: [1, 0], down: [0, -1], left: [-1, 0] };
    Object.entries(dirs).forEach(([name, [x, y]]) => {
      const m = new THREE.Mesh(new THREE.ShapeGeometry(arrow), new THREE.MeshBasicMaterial({ color: C.cream, toneMapped: false }));
      m.position.set(x * 0.41 * k, y * 0.41 * k, 0.138); m.rotation.z = Math.atan2(-x, y); m.scale.setScalar(k); pad.add(m);
      const anchor = new THREE.Object3D(); anchor.position.set(x * 0.4 * k, y * 0.4 * k, 0.14); pad.add(anchor);
      this.keys.push({ el: $('.dpad-' + name), anchor, size: 44, tilt: [x, y], v: 0 });
    });
    this.pad = pad;

    // A and B: big arcade buttons
    const r = 0.27 * k;
    const arcade = (sel, letter, text, color, ink, x, y) => {
      put(disc(r + 0.07, 0.03, 0.03), gold, x, y, 0);
      const cap = new THREE.Group(); cap.position.set(x, y, 0.06); d.add(cap);
      put(disc(r, 0.13, 0.07), plastic(color, { roughness: 0.25 }), 0, 0, 0, cap);
      const l = label(letter, ink, 40 * k, r * 1.5, r * 1.5); l.position.z = 0.206; cap.add(l);
      const t = label(text, C.cream, 25 * k, 0.8, 0.3); t.position.set(x, y - r - 0.19, 0.012); d.add(t);
      this.keys.push({ el: $(sel), anchor: cap, size: 60 * k, travel: 0.1, z: 0.06, v: 0 });
    };
    const ax = half - r - 0.1;
    arcade('#btn-a', 'A', 'OK', '#D42A22', C.cream, ax, 0.2);
    arcade('#btn-b', 'B', 'Back', '#F0A92E', C.ink, ax - 2 * r - 0.17, 0.06);

    // Music and sound
    const mx = (px + 0.68 * k + (ax - 3 * r - 0.24)) / 2;
    const small = (sel, y) => {
      const cap = new THREE.Group(); cap.position.set(mx, y, 0.03); d.add(cap);
      put(new RoundedBoxGeometry(0.48 * k, 0.42 * k, 0.14, 3, 0.05), plastic('#2A2421', { roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3 }), 0, 0, 0.03, cap);
      const tex = canvasTexture(160, 160, () => {});
      const icon = new THREE.Mesh(new THREE.PlaneGeometry(0.3 * k, 0.3 * k), new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false }));
      icon.position.z = 0.104; cap.add(icon);
      const key = { el: $(sel), anchor: cap, size: 46, travel: 0.07, z: 0.03, v: 0, icon: tex, shown: '' };
      this.keys.push(key);
    };
    small('#music-btn', 0.29);
    small('#sound-btn', -0.29);
  }

  // The button icons are the same pixel icons as the flat version, read from the page.
  drawIcons() {
    this.keys.forEach((key) => {
      if (!key.icon) return;
      const on = key.el.classList.contains('is-on'), pressed = key.el.getAttribute('aria-pressed');
      const state = `${on}${pressed}`;
      if (state === key.shown) return;
      key.shown = state;
      const svg = key.el.querySelector('svg');
      const [, , w, h] = svg.getAttribute('viewBox').split(' ').map(Number);
      const g = key.icon.image.getContext('2d'), u = Math.floor(150 / Math.max(w, h));
      g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 160, 160);
      g.fillStyle = on ? '#FFC04A' : C.cream;
      g.setTransform(u, 0, 0, u, Math.round((160 - w * u) / 2), Math.round((160 - h * u) / 2));
      svg.querySelectorAll('path').forEach((p) => {
        if (p.matches('.sound-off') && pressed === 'true') return;
        if (p.matches('.sound-waves') && pressed === 'false') return;
        g.fill(new Path2D(p.getAttribute('d')));
      });
      key.icon.needsUpdate = true;
      this.wake(200);
    });
  }

  /* ---------- pixel pictures ---------- */

  makeScreenTexture(sw, sh) {
    const w = Math.round(sw * 100), h = Math.round(sh * 100);
    const draw = (g) => {
      g.setTransform(2, 0, 0, 2, 0, 0);
      g.imageSmoothingEnabled = false;
      g.fillStyle = C.screen; g.fillRect(0, 0, w, h);
      if (this.waveFrame === null) return;
      const rnd = seeded(99);
      g.fillStyle = '#2F5A49';
      for (let i = 0; i < 46; i++) g.fillRect(Math.floor(rnd() * w / 4) * 4, Math.floor(rnd() * h / 4) * 4, 4, 4);
      const elf = this.images[this.waveFrame || 0];
      const gap = Math.max(0, h - 24);
      const u = clamp(Math.floor((gap - 196) / 36), 3, 7);           // whole pixels only
      const ew = 38 * u, eh = 36 * u;
      const block = 196 + eh, y = Math.max(10, (h - block) * 0.42);
      g.textAlign = 'center'; g.textBaseline = 'alphabetic';
      const big = w >= 330 ? 81 : 54;
      g.fillStyle = C.cream; g.font = '400 54px "Jersey 15"'; g.fillText('Make a', w / 2, y + 42);
      g.fillStyle = C.mustard; g.font = `400 ${big}px "Jersey 15"`; g.fillText('Christmas', w / 2, y + 104);
      g.fillStyle = C.cream; g.font = '400 54px "Jersey 15"'; g.fillText('wish', w / 2, y + 152);
      g.fillStyle = '#DCE8F2';
      for (let x = 0; x < w; x += 4) g.fillRect(x, h - 20 - Math.round(Math.sin(x * 0.03) * 2 + Math.sin(x * 0.011) * 2) * 4, 4, 60);
      g.drawImage(elf, Math.round((w - ew) / 2), h - eh - 16, ew, eh);
      g.fillStyle = 'rgba(0,0,0,.14)';
      for (let i = 0; i < h; i += 4) g.fillRect(0, i, w, 2);
    };
    this.drawScreen = draw;
    return canvasTexture(w * 2, h * 2, draw);
  }

  // Light sliding across the glass. It moves a little as you look around.
  makeSheen() {
    const t = canvasTexture(256, 256, (g) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256);
      const d = g.createLinearGradient(40, 20, 216, 236);
      [[0, 0], [0.3, 0], [0.34, 0.13], [0.5, 0.1], [0.53, 0], [0.58, 0], [0.6, 0.07], [0.66, 0.06], [0.68, 0], [1, 0]]
        .forEach(([at, a]) => d.addColorStop(at, `rgba(200,225,255,${a})`));
      g.fillStyle = d; g.fillRect(0, 0, 256, 256);
    });
    t.wrapS = THREE.ClampToEdgeWrapping;
    return t;
  }

  makeSign(W, H) {
    return canvasTexture(W * 300, H * 300, (g, w, h) => {
      const d = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.6);
      d.addColorStop(0, '#E23A30'); d.addColorStop(1, '#8E1A16');
      g.fillStyle = d; g.fillRect(0, 0, w, h);
      const size = Math.floor(Math.min(h * 0.66, w / 7.2) / 8) * 8;
      g.font = `400 ${size}px "Tiny5"`; g.textBaseline = 'middle'; g.letterSpacing = `${size / 16}px`;
      const a = 'XMAS ', b = 'ARCADE', wa = g.measureText(a).width, wb = g.measureText(b).width;
      const x = (w - wa - wb) / 2;
      g.fillStyle = '#FFF3D6'; g.fillText(a, x, h / 2 + size * 0.04);
      g.fillStyle = '#FFC04A'; g.fillText(b, x + wa, h / 2 + size * 0.04);
    });
  }

  // A pixel snowflake on the machine's sides.
  sideArt() {
    return canvasTexture(260, 260, (g) => {
      const u = 20, on = new Set();
      for (let i = -6; i <= 6; i++) { on.add(`${i},0`); on.add(`0,${i}`); if (Math.abs(i) <= 4) { on.add(`${i},${i}`); on.add(`${i},${-i}`); } }
      [[4, 1], [5, 2], [4, -1], [5, -2]].forEach(([x, y]) => [[x, y], [-x, y], [y, x], [y, -x]].forEach((q) => on.add(q.join())));
      on.forEach((q) => { const [x, y] = q.split(',').map(Number); g.fillStyle = C.cream; g.fillRect((x + 6) * u, (y + 6) * u, u, u); });
    });
  }

  /* ---------- page ↔ scene ---------- */

  // Lay the real (invisible) buttons over the 3D ones, as seen from the docked camera.
  placeButtons() {
    const cam = new THREE.PerspectiveCamera(FOV, this.vw / this.vh, 0.5, 120);
    cam.position.copy(this.dock.pos); cam.lookAt(this.dock.look); cam.updateMatrixWorld();
    this.cab.updateMatrixWorld(true);
    const v = new THREE.Vector3();
    this.keys.forEach(({ el, anchor, size }) => {
      anchor.getWorldPosition(v).project(cam);
      const s = Math.max(44, size);
      el.style.setProperty('--kx', `${((v.x + 1) / 2) * this.vw - s / 2}px`);
      el.style.setProperty('--ky', `${((1 - v.y) / 2) * this.vh - s / 2}px`);
      el.style.setProperty('--ks', `${s}px`);
    });
  }

  bind() {
    document.addEventListener('xmas:screen', (e) => this.setScreen(e.detail));
    document.addEventListener('xmas:progress', (e) => { this.progress = e.detail; $('#display').scrollTop = 0; this.wake(900); });

    let timer = 0, w = this.vw;
    window.addEventListener('resize', () => {
      // A phone keyboard also changes the height; leave the machine alone while typing.
      if (document.activeElement?.matches('input[type="text"], textarea') && html.clientWidth === w) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (window.innerHeight < 600) { this.stop(); return; }     // turned sideways: too short for the machine
        w = html.clientWidth;
        this.layout();
      }, 120);
    });

    // Look around: the mouse moves the view a little, a drag moves it more.
    const o = this.orbit;
    let drag = null;
    window.addEventListener('pointermove', (e) => {
      if (drag && this.showing) { this.prize.drag(e.clientX - drag.sx, e.clientY - drag.sy); drag.sx = e.clientX; drag.sy = e.clientY; }
      else if (drag) { o.tx = clamp(drag.x + (e.clientX - drag.sx) * -0.006, -0.75, 0.75); o.ty = clamp(drag.y + (e.clientY - drag.sy) * 0.002, -0.06, 0.2); }
      else if (e.pointerType === 'mouse') { o.tx = (e.clientX / this.vw - 0.5) * -0.22; o.ty = (e.clientY / this.vh - 0.5) * 0.05; }
    }, { passive: true });
    this.canvas.addEventListener('pointerdown', (e) => { drag = { sx: e.clientX, sy: e.clientY, x: o.tx, y: o.ty }; if (this.showing) this.prize.grab(); });
    const end = () => { if (drag) { drag = null; this.prize.release(); o.tx = 0; o.ty = 0; } };
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);

    // The result buttons can grow (the copy-link box): make room.
    new ResizeObserver(() => { if (this.view === 'card') this.framePrize(); }).observe($('#result .actions'));

    this.canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.stop(); });
  }

  setScreen(id, instant = false) {
    const view = { welcome: 'home', quiz: 'dock', reveal: 'gift', result: 'card' }[id];
    $('#display').scrollTop = 0;
    if (view === 'home') { this.progress = 0; this.frameWelcome(); this.prize.hide(); }
    if (view === 'gift' || view === 'card') this.framePrize();
    if (view !== 'dock') html.classList.remove('is-docked');
    if (view !== this.view) {
      this.from = this.now && { ...this.now, pos: this.now.pos.clone(), look: this.now.look.clone() };
      this.view = view;
      this.t = instant || !this.from ? 1 : 0;
      if (view === 'dock' && this.t === 1) { html.classList.add('is-docked'); this.paintScreen(null); }
    }
    this.wake(500);
  }

  get showing() { return this.view === 'gift' || this.view === 'card'; }

  // Called by js/app.js. Each resolves when the show is over.
  async reveal({ id, sprite, name, scene, thing, sfx, onShake }) {
    const image = await loadImage(sprite);
    await this.prize.open({ image, id, name, scene, thing, sfx, onShake });
  }
  shake(amount) { this.prize.shake(amount); }
  deal(opts) { return this.prize.deal(opts); }

  // frame 0 or 1: the waving elf. null: an empty screen behind the HTML.
  paintScreen(frame) {
    this.waveFrame = frame;
    this.drawScreen(this.screenTex.image.getContext('2d'));
    this.screenTex.needsUpdate = true;
  }

  wake(ms) { this.awake = Math.max(this.awake, performance.now() + ms); }

  stop() {
    this.renderer.setAnimationLoop(null);
    this.canvas.remove();
    html.classList.remove('is-3d', 'is-docked', 'is-ready');
    window.XMAS.stage = null;
    this.prize.finish();
    this.keys.forEach(({ el }) => el.removeAttribute('style'));
  }

  frame(ms) {
    const dt = Math.min(0.05, (ms - (this.last || ms)) / 1000);
    this.last = ms;

    // Buttons follow the page: a tap, the keyboard and the D-pad all press them.
    this.drawIcons();
    let tx = 0, ty = 0, moving = false;
    this.keys.forEach((k) => {
      const down = k.el.matches(':active') || k.el.classList.contains('is-down') ? 1 : 0;
      const v = k.v + (down - k.v) * Math.min(1, dt * (down ? 40 : 18));
      if (Math.abs(v - k.v) > 0.0005) moving = true;
      k.v = v;
      if (k.tilt) { tx += k.tilt[0] * v; ty += k.tilt[1] * v; } else k.anchor.position.z = k.z - k.travel * v;
    });
    this.pad.rotation.set(-ty * 0.16, tx * 0.16, 0);

    this.bulbs.forEach((b, i) => {
      // Welcome: they chase. Quiz: one stays on for every question reached.
      const on = this.progress ? (i < this.progress ? 1 : 0) : (Math.floor(ms / 380) % 3 === i % 3 ? 1 : 0.12);
      const v = this.glow[i] + (on - this.glow[i]) * Math.min(1, dt * 9);
      if (Math.abs(v - this.glow[i]) > 0.002) moving = true;
      this.glow[i] = v;
      b.mat.color.copy(b.color).multiplyScalar(0.07 + 0.25 * v);
      b.mat.emissiveIntensity = v * 0.95;
      b.halo.material.opacity = v * 0.9;
    });

    if (this.t === 1 && this.view === 'dock' && this.prize.dim < 0.01 && !moving && ms > this.awake) return;       // docked and still: save battery

    if (this.t < 1) {
      this.t = Math.min(1, this.t + (dt * 1000) / DOCK_MS);
      if (this.t === 1 && this.view === 'dock') { html.classList.add('is-docked'); this.paintScreen(null); }
    }
    const e = this.t < 0.5 ? 4 * this.t ** 3 : 1 - (-2 * this.t + 2) ** 3 / 2;

    const o = this.orbit, f = Math.min(1, dt * 6);
    o.x += (o.tx - o.x) * f; o.y += (o.ty - o.y) * f;
    const az = -0.4 + Math.sin(ms / 4200) * 0.05 + o.x, el = 0.1 + o.y;
    const h = this.home;
    const to = {
      home: () => ({
        look: h.look, ox: h.ox, oy: h.oy, dock: 0,
        pos: new THREE.Vector3(h.look.x + Math.sin(az) * Math.cos(el) * h.dist, h.look.y + Math.sin(el) * h.dist, h.look.z + Math.cos(az) * Math.cos(el) * h.dist),
      }),
      dock: () => ({ ...this.dock, ox: 0, oy: 0, dock: 1 }),
      gift: () => this.giftPose,
      card: () => this.cardPose,
    }[this.view]();
    const a = this.t < 1 && this.from ? this.from : to;
    const now = this.now = {
      pos: a.pos.clone().lerp(to.pos, e), look: a.look.clone().lerp(to.look, e),
      ox: lerp(a.ox, to.ox, e), oy: lerp(a.oy, to.oy, e), dock: lerp(a.dock, to.dock, e),
    };
    const cam = this.camera;
    cam.position.copy(now.pos);
    cam.lookAt(now.look);
    cam.setViewOffset(this.vw, this.vh, now.ox, now.oy, this.vw, this.vh);
    this.glass.material.opacity = 1 - now.dock;
    this.glass.material.map.offset.x = (az + 0.4) * 0.9;

    // Lights down on the machine, spotlight up on the prize.
    this.prize.update(dt, ms, this.showing);
    const dim = this.prize.dim;
    this.key.intensity = 1250 * (1 - 0.72 * dim);
    this.scene.environmentIntensity = 0.55 * (1 - 0.25 * dim);
    this.renderer.shadowMap.autoUpdate = this.showing;

    const frame = Math.floor(ms / 450) % 2;
    if (frame !== this.waveFrame && (this.view === 'home' || (this.view === 'dock' && this.t < 1))) {
      this.paintScreen(frame);
    }

    const p = this.flakes.geometry.attributes.position;
    for (let i = 0; i < this.flakeN; i++) {
      let y = p.getY(i) - this.flakeV[i] * dt;
      if (y < 0) y += 16;
      p.setXY(i, p.getX(i) + Math.sin(ms / 1400 + i) * dt * 0.16, y);
    }
    p.needsUpdate = true;

    this.renderer.render(this.scene, cam);
    if (!html.classList.contains('is-ready')) html.classList.add('is-ready');
  }
}

/* ---------- start ---------- */

const loadImage = (src) => new Promise((ok, no) => {
  const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = new URL(src, ROOT).href;
});

if (html.classList.contains('is-3d')) {
  try {
    const [a, b] = await Promise.all([
      loadImage('assets/characters/host-1.svg'), loadImage('assets/characters/host-2.svg'),
      document.fonts.load('54px "Jersey 15"', 'Make a Christmas wish 2027'), document.fonts.load('64px "Tiny5"', 'XMAS ARCADE'),
    ]);
    window.XMAS.stage = new Stage([a, b]);
  } catch (err) {
    console.warn('3D stage unavailable, using the flat version.', err);
    $('#scene')?.remove();
    html.classList.remove('is-3d', 'is-docked', 'is-ready');
  }
}
