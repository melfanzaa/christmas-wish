/* The prize, part of the 3D stage: the gift, the snow globe inside it, and the wish card you can tilt.
   Characters are built from the same pixel sprites as the flat version: swap a sprite and the cubes follow. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { INNER, FLOOR, SNOW_Y, PLATE_Y, buildGlobe } from './globe.js';

const CELLS = 36;                               // sprites are 36 x 36 pixels
const INK = '#1e1a17';
const CUBE = 0.074;
const SPOT = new THREE.Vector3(0.4, 0, 6.6);    // where the gift lands, in front of the machine
export const CARD_W = 2.25, CARD_H = 4;          // 9:16, like the picture
const GLOBE = 0.6, FLAKES = 110;
const GIFT_H = 1.5;
export const VIEW_AZ = 0.72;                    // look past the machine into the trees

// The back of each head, so the figure still makes sense when you turn it around.
const HAIR = {
  elf: { color: '#D9662B', x: [8, 24], y: [12, 24] },
  reindeer: { color: '#8A5A3C', x: [7, 21], y: [9, 24] },
  santa: { color: '#8B5A3C', x: [6, 24], y: [12, 24] },
  grouch: { color: '#FFFFFF', x: [8, 24], y: [11, 22] },
};

const ease = {
  out: (t) => 1 - (1 - t) ** 4,
  inOut: (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2,
  linear: (t) => t,
};

/* ---------- pixels → cubes ---------- */

function readPixels(img) {
  const s = 16, c = document.createElement('canvas');
  c.width = c.height = CELLS * s;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  g.drawImage(img, 0, 0, c.width, c.height);
  const d = g.getImageData(0, 0, c.width, c.height).data;
  const grid = [];
  for (let y = 0; y < CELLS; y++) {
    grid.push([]);
    for (let x = 0; x < CELLS; x++) {
      const i = ((y * s + s / 2) * c.width + x * s + s / 2) * 4;
      grid[y].push(d[i + 3] > 127 ? '#' + [d[i], d[i + 1], d[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('') : null);
    }
  }
  return grid;
}

export function buildFigure(img, id) {
  const raw = readPixels(img);
  const at = (g, x, y) => (y >= CELLS ? 'edge' : g[y]?.[x] ?? null);

  // The black outline is for flat art. In 3D, light and shadow draw the edge, so take it off.
  // Three passes, because corners of the outline are up to three pixels thick.
  let grid = raw;
  for (let pass = 0; pass < 3; pass++) {
    const g = grid;
    grid = g.map((row, y) => row.map((c, x) => {
      if (c !== INK) return c;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if ((!pass || !dx || !dy) && !at(g, x + dx, y + dy)) return null;
      return c;
    }));
  }

  // How far each pixel is from the outline: the middle gets thick, the edges stay thin.
  const thick = grid.map((row, y) => row.map((c, x) => {
    if (!c) return 0;
    let best = 99;
    for (let dy = -9; dy <= 9; dy++) for (let dx = -9; dx <= 9; dx++) if (!at(grid, x + dx, y + dy)) best = Math.min(best, Math.hypot(dx, dy));
    const d = Math.min(best, 9);
    return Math.max(1, Math.round(Math.sqrt((d - 0.95) * (18 - d)) * 0.72));
  }));

  const hair = HAIR[id];
  const main = grid.map((row, y) => {               // most used color in a row, for the back of the body
    const n = {};
    row.forEach((c) => { if (c && c !== INK) n[c] = (n[c] || 0) + 1; });
    return Object.keys(n).sort((a, b) => n[b] - n[a])[0] || row.find(Boolean);
  });
  const backColor = (x, y, c) => {
    if (hair && x >= hair.x[0] && x <= hair.x[1] && y >= hair.y[0] && y <= hair.y[1]) return hair.color;
    return y > 24 ? main[y] : (c === INK ? main[y] : c);
  };

  const solid = (x, y, z) => { const t = thick[y]?.[x] || 0; return t > 0 && z >= -t + 1 && z <= t - 1; };
  const cubes = [];
  for (let y = 0; y < CELLS; y++) for (let x = 0; x < CELLS; x++) {
    const c = grid[y][x];
    if (!c) continue;
    const t = thick[y][x];
    for (let z = -t + 1; z <= t - 1; z++) {
      if (solid(x - 1, y, z) && solid(x + 1, y, z) && solid(x, y - 1, z) && solid(x, y + 1, z) && solid(x, y, z - 1) && solid(x, y, z + 1)) continue;
      // Face details stay on the front layer.
      const color = z === t - 1 ? c : z < 0 ? backColor(x, y, c) : (c === INK ? backColor(x, y, c) : c);
      cubes.push([x, y, z, color]);
    }
  }

  const mesh = new THREE.InstancedMesh(
    new RoundedBoxGeometry(1, 1, 1, 1, 0.11),
    new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 }), cubes.length);
  const m = new THREE.Matrix4(), col = new THREE.Color();
  cubes.forEach(([x, y, z, c], i) => {
    m.makeScale(CUBE, CUBE, CUBE).setPosition((x - CELLS / 2 + 0.5) * CUBE, (CELLS - y - 0.5) * CUBE, z * CUBE);
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, col.set(c));
  });
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  return mesh;
}

/* ---------- the prize ---------- */

export class Prize {
  constructor(stage) {
    this.stage = stage;
    this.tweens = new Set();
    this.group = new THREE.Group();
    this.group.position.copy(SPOT);
    this.group.visible = false;
    stage.scene.add(this.group);

    this.turn = { yaw: 0, pitch: 0, vy: 0, held: false, since: 0 };   // what the player is turning

    this.makeGift();
    this.makeConfetti();
    this.makeCard();

    const spot = this.spot = new THREE.SpotLight('#FFE9CF', 0, 0, 0.42, 0.75, 2);
    spot.position.set(SPOT.x + 7.5, 9.5, SPOT.z + 6.5);
    spot.target.position.set(SPOT.x, 2.1, SPOT.z);
    spot.castShadow = true;
    spot.shadow.mapSize.set(1024, 1024);
    spot.shadow.radius = 5;
    spot.shadow.normalBias = 0.03;
    spot.shadow.camera.near = 4; spot.shadow.camera.far = 26;
    stage.scene.add(spot, spot.target);
    this.inner = new THREE.PointLight('#FFC66B', 0, 6, 2);
    this.inner.position.y = 1.2;
    this.group.add(this.inner);
    this.dim = 0;
  }

  tween(ms, step, curve = ease.out) {
    return new Promise((done) => {
      if (this.over) { step(1); done(); return; }
      this.tweens.add({ ms, t: 0, step, curve, done });
    });
  }

  wait(ms) { return this.tween(ms, () => {}); }

  makeGift() {
    const g = this.gift = new THREE.Group();
    this.group.add(g);
    const paper = new THREE.MeshPhysicalMaterial({ color: '#C22A22', roughness: 0.5, clearcoat: 0.5, clearcoatRoughness: 0.3 });
    const inside = new THREE.MeshStandardMaterial({ color: '#5A120E', roughness: 0.9 });
    const satin = new THREE.MeshPhysicalMaterial({ color: '#F3E3BE', roughness: 0.3, sheen: 1, sheenColor: new THREE.Color('#FFFFFF'), sheenRoughness: 0.4 });
    const add = (parent, geo, mat, x, y, z) => {
      const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
    };
    const W = 2.5, D = 2.3, H = GIFT_H, wall = 0.08;
    [[0, D / 2, W, wall], [0, -D / 2, W, wall], [W / 2, 0, wall, D], [-W / 2, 0, wall, D]]
      .forEach(([x, z, w, d]) => add(g, new RoundedBoxGeometry(w + wall * (w > d ? 1 : 0), H, d + wall * (d > w ? 1 : 0), 2, 0.03), paper, x, H / 2, z));
    add(g, new THREE.BoxGeometry(W, 0.05, D), inside, 0, 0.1, 0);
    [[0, D / 2 + wall / 2, 0.36, 0.012], [0, -D / 2 - wall / 2, 0.36, 0.012], [W / 2 + wall / 2, 0, 0.012, 0.36], [-W / 2 - wall / 2, 0, 0.012, 0.36]]
      .forEach(([x, z, w, d]) => add(g, new THREE.BoxGeometry(w, H - 0.02, d), satin, x, H / 2, z));

    const lid = this.lid = new THREE.Group();
    g.add(lid);
    const lw = W + 0.3, ld = D + 0.3, lh = 0.36;
    add(lid, new RoundedBoxGeometry(lw, lh, ld, 3, 0.05), paper, 0, 0, 0);
    add(lid, new THREE.BoxGeometry(0.37, lh + 0.015, ld + 0.015), satin, 0, 0, 0);
    add(lid, new THREE.BoxGeometry(lw + 0.015, lh + 0.015, 0.37), satin, 0, 0, 0);
    [-1, 1].forEach((s) => {
      const loop = add(lid, new THREE.TorusGeometry(0.34, 0.1, 12, 36), satin, s * 0.36, lh / 2 + 0.24, 0);
      loop.scale.set(1.1, 0.72, 2); loop.rotation.z = s * 0.35;
      const tail = add(lid, new RoundedBoxGeometry(0.7, 0.04, 0.26, 2, 0.015), satin, s * 0.42, lh / 2 + 0.07, 0.34);
      tail.rotation.set(0.1, s * -0.7, s * -0.12);
    });
    add(lid, new THREE.SphereGeometry(0.17, 20, 14), satin, 0, lh / 2 + 0.15, 0);

    this.stand = new THREE.Group();             // holds the snow globe
    this.group.add(this.stand);
  }

  /* ---------- snow globe ---------- */

  makeGlobe(image, id, name, scene, thing) {
    this.stand.traverse((o) => {
      o.geometry?.dispose();
      if (o.material) { o.material.map?.dispose(); o.material.dispose(); }
      if (o.isInstancedMesh) o.dispose();
    });
    this.stand.clear();
    const figure = this.figure = buildFigure(image, id);
    const { group, plate } = buildGlobe(id, figure, scene, thing);
    group.scale.setScalar(GLOBE);
    group.position.y = -FLOOR * GLOBE;
    this.stand.add(group);

    // The name, engraved on the plate. Drawn as plain text.
    const c = document.createElement('canvas'); c.width = 630; c.height = 168;
    const g = c.getContext('2d');
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '3px';
    let size = 135;
    do { g.font = `400 ${size}px "Jersey 15", monospace`; size -= 5; } while (g.measureText(name).width > 560 && size > 30);
    g.fillStyle = '#3A1E08'; g.fillText(name, 315, 84);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 0.56), new THREE.MeshBasicMaterial({ map: this.texture(c), transparent: true, toneMapped: false, fog: false }));
    label.position.z = 0.064;
    plate.add(label);

    // Snow as tiny cubes. Turning the globe stirs it up.
    const snow = this.snow = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: '#FFFFFF', emissive: '#FFFFFF', emissiveIntensity: 0.35, roughness: 0.6 }), FLAKES);
    snow.frustumCulled = false;
    this.flakes = Array.from({ length: FLAKES }, (_, i) => {
      const a = i * 2.399, h = ((i * 37) % FLAKES) / FLAKES, y = SNOW_Y + 0.2 + h * (INNER * 0.9 - SNOW_Y - 0.2);
      const w = Math.sqrt(Math.max(0, (INNER * 0.93) ** 2 - y * y)) * Math.sqrt(((i * 61) % FLAKES) / FLAKES);
      return { p: new THREE.Vector3(Math.cos(a) * w, y, Math.sin(a) * w), v: new THREE.Vector3(), s: 0.026 + ((i * 17) % 10) * 0.0034, i };
    });
    this.stir = 0;
    this.lastYaw = null;
    group.add(snow);
  }

  updateSnow(dt, ms) {
    const yaw = this.stand.rotation.y + this.stand.rotation.x * 2;
    const turned = this.lastYaw === null ? 0 : Math.abs(yaw - this.lastYaw) / Math.max(dt, 0.004);
    this.lastYaw = yaw;
    // Slow drifting doesn't count, only a real turn.
    this.stir = Math.min(1, Math.max(this.stir - dt * 0.9, (turned - 0.8) / 6));
    const o = this.tmp ||= new THREE.Object3D(), max = INNER * 0.93;
    this.flakes.forEach((f) => {
      const { p, v, i } = f, push = Math.max(0, this.stir) * 7 * dt;
      v.x += Math.sin(ms / 170 + i * 1.7) * push - v.x * dt * 1.8;
      v.z += Math.cos(ms / 190 + i * 2.3) * push - v.z * dt * 1.8;
      v.y += (Math.sin(ms / 230 + i * 3.1) + 0.55) * push + (-0.22 - 0.1 * (i % 3) - v.y) * dt * 1.6;
      p.addScaledVector(v, dt);
      p.x += Math.sin(ms / 1100 + i) * dt * 0.05;
      const len = p.length();
      if (len > max) { p.multiplyScalar(max / len); v.multiplyScalar(0.5); }
      if (p.y < SNOW_Y + 0.1) {                  // landed: start again near the top
        const a = i * 2.399 + ms, w = max * 0.75 * Math.sqrt((i % 23) / 23);
        p.set(Math.cos(a) * w, Math.sqrt(max * max - w * w) * 0.97, Math.sin(a) * w); v.set(0, -0.1, 0);
      }
      o.position.copy(p); o.rotation.set(ms / 900 + i, ms / 1300 + i * 2, 0); o.scale.setScalar(f.s); o.updateMatrix();
      this.snow.setMatrixAt(i, o.matrix);
    });
    this.snow.instanceMatrix.needsUpdate = true;
  }

  makeConfetti() {
    const n = this.bitN = 130;
    const bits = this.bits = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), new THREE.MeshStandardMaterial({ roughness: 0.5 }), n);
    const col = new THREE.Color();
    ['#E8463C', '#E9A93A', '#F39AB0', '#F6EBCF', '#2E8A5C'].forEach((c, k, all) => {
      for (let i = k; i < n; i += all.length) bits.setColorAt(i, col.set(c));
    });
    bits.frustumCulled = false; bits.visible = false;
    this.bitV = Array.from({ length: n }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), s: 0 }));
    this.group.add(bits);
  }

  burst() {
    this.bitV.forEach((b, i) => {
      const a = i * 2.399, r = 0.5 + ((i * 37) % 100) / 60;
      b.p.set(0, GIFT_H, 0);
      b.v.set(Math.cos(a) * r * 1.6, 5 + ((i * 53) % 100) / 26, Math.sin(a) * r * 1.6);
      b.r.set(i, i * 2, i * 3); b.s = 1;
    });
    this.bits.visible = true;
  }

  /* ---------- card ---------- */

  makeCard() {
    const card = this.card = new THREE.Group();
    card.visible = false;
    this.stage.scene.add(card);
    const shape = new THREE.Shape();
    const w = CARD_W / 2, h = CARD_H / 2, r = 0.11;
    shape.moveTo(-w + r, -h); shape.lineTo(w - r, -h); shape.quadraticCurveTo(w, -h, w, -h + r);
    shape.lineTo(w, h - r); shape.quadraticCurveTo(w, h, w - r, h);
    shape.lineTo(-w + r, h); shape.quadraticCurveTo(-w, h, -w, h - r);
    shape.lineTo(-w, -h + r); shape.quadraticCurveTo(-w, -h, -w + r, -h);

    this.edge = new THREE.MeshStandardMaterial({ color: '#E2A23A', metalness: 1, roughness: 0.3 });
    const slab = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), this.edge);
    slab.position.z = -0.025; slab.castShadow = true;
    card.add(slab);

    const faceGeo = new THREE.ShapeGeometry(shape, 8);
    const p = faceGeo.attributes.position, uv = faceGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / CARD_W + 0.5, p.getY(i) / CARD_H + 0.5);
    // The art is shown exactly as drawn. Shine sits on top of it, on its own layers.
    this.front = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }));
    this.front.position.z = 0.043;
    this.back = new THREE.Mesh(faceGeo, new THREE.MeshBasicMaterial({ map: this.backArt(), toneMapped: false, fog: false }));
    this.back.position.z = -0.043; this.back.rotation.y = Math.PI;
    card.add(this.front, this.back);

    const layer = (mat, z) => [1, -1].map((s) => {
      const m = new THREE.Mesh(faceGeo, mat); m.position.z = z * s; m.rotation.y = s < 0 ? Math.PI : 0; card.add(m); return m;
    });
    const add = { blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, fog: false };
    this.sheen = new THREE.MeshBasicMaterial({ map: this.bands([[0.40, 0], [0.46, 0.15], [0.52, 0.15], [0.55, 0], [0.6, 0], [0.62, 0.1], [0.66, 0]], () => '255,246,230'), ...add });
    layer(this.sheen, 0.047);
  }

  texture(canvas) {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = this.stage.renderer.capabilities.getMaxAnisotropy();
    if (window.devicePixelRatio >= 2) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }   // sharper small text
    return t;
  }

  // Diagonal light bands that slide as the card turns.
  bands(stops, rgb) {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const g = c.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 512, 512);
    const d = g.createLinearGradient(0, 120, 512, 392);
    d.addColorStop(0, 'rgba(0,0,0,0)');
    stops.forEach(([at, a], i) => d.addColorStop(at, `rgba(${rgb(i)},${a})`));
    d.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = d; g.fillRect(0, 0, 512, 512);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  // Back of the card: night, a gold frame and one pixel snowflake.
  backArt() {
    const c = document.createElement('canvas'); c.width = 540; c.height = 960;
    const g = c.getContext('2d');
    g.fillStyle = '#0B2219'; g.fillRect(0, 0, 540, 960);
    const flake = (cx, cy, u, color) => {
      g.fillStyle = color;
      const px = (x, y) => g.fillRect(cx + (x - 0.5) * u, cy + (y - 0.5) * u, u, u);
      for (let i = -6; i <= 6; i++) { px(i, 0); if (i) px(0, i); if (i && Math.abs(i) <= 4) { px(i, i); px(i, -i); } }
      [[4, 1], [5, 2], [4, -1], [5, -2]].forEach(([x, y]) => { px(x, y); px(-x, y); px(y, x); px(y, -x); });
    };
    for (let y = 0; y < 9; y++) for (let x = 0; x < 5; x++) flake(54 + x * 108, 48 + y * 108, 4, '#123227');
    g.fillStyle = '#0B2219'; g.fillRect(130, 290, 280, 380);
    flake(270, 430, 18, '#F2BE62');
    g.fillStyle = '#FBF1DC'; g.textAlign = 'center'; g.font = '400 108px "Jersey 15", monospace'; g.letterSpacing = '4px';
    g.fillText('2027', 272, 650);
    g.strokeStyle = '#E2A23A'; g.lineWidth = 6; g.strokeRect(24, 24, 492, 912);
    return this.texture(c);
  }

  /* ---------- the show ---------- */

  async open({ image, id, name, scene, thing, sfx, onShake = () => {} }) {
    this.makeGlobe(image, id, name, scene, thing);

    this.group.visible = true; this.card.visible = false; this.bits.visible = false;
    this.gift.visible = this.lid.visible = true; this.stand.visible = false;
    this.lid.position.set(0, GIFT_H + 0.02, 0); this.lid.rotation.set(0, 0, 0);
    Object.assign(this.turn, { yaw: 0, pitch: 0, vy: 0, held: false, free: false });
    const g = this.gift;
    g.rotation.set(0, VIEW_AZ - 0.42, 0);
    g.scale.setScalar(0.001);

    // Out of the machine, up, and down onto the snow. Shakes on the way already count.
    this.shaking = { power: 0, kick: 0, phase: 0, idle: 0, rattled: 0, sfx, onShake, done: null };
    await this.wait(250);
    const from = new THREE.Vector3(0, 1.4, 1.6).sub(SPOT);
    await this.tween(620, (t) => {
      g.position.lerpVectors(from, new THREE.Vector3(), t);
      g.position.y = from.y * (1 - t) + Math.sin(t * Math.PI) * 2.6;
      g.scale.setScalar(0.25 + 0.75 * t);
      g.rotation.z = (1 - t) * 0.9;
    }, ease.linear);
    sfx('rattle');
    this.tween(260, (t) => { const q = Math.sin(t * Math.PI) * 0.12; g.scale.set(1 + q * 0.6, 1 - q, 1 + q * 0.6); }, ease.linear);

    // The player shakes it open: by moving the phone, tapping the gift, or the button.
    await this.waitForShakes();
    g.rotation.x = g.rotation.z = 0; g.position.y = 0;

    // Pop.
    sfx('pop');
    this.burst();
    this.tween(900, (t) => {
      this.lid.position.set(-3.6 * t, GIFT_H + 5.2 * t - 1.5 * t * t, -2.6 * t);
      this.lid.rotation.set(t * 2.2, t * 1.4, t * 3.6);
    }, (t) => 1 - (1 - t) ** 2).then(() => { this.lid.visible = false; });
    this.tween(900, (t) => { this.inner.intensity = 10 + Math.sin(t * Math.PI) * 60; }, ease.linear);
    this.stand.visible = true;
    await this.tween(750, (t) => {
      this.stand.position.y = -1.2 + (GIFT_H + 0.06 + 1.2) * t;
      this.stand.scale.setScalar(Math.max(0.01, 0.45 + 0.55 * t));
      this.turn.yaw = (1 - t) * -Math.PI * 2;
    }, ease.back);
    this.turn.yaw = 0; this.turn.free = true; this.turn.since = performance.now();
  }

  waitForShakes() {
    if (this.over || !this.shaking) return Promise.resolve();
    return new Promise((done) => { this.shaking.done = done; });
  }

  // One shake. While the gift is closed it fills the meter; after that it stirs the snow in the globe.
  shake(amount = 0.2) {
    const s = this.shaking;
    if (s) {
      s.power = Math.min(1, s.power + amount);
      s.kick = 1; s.idle = 0;
      const now = performance.now();
      if (now - s.rattled > 110) { s.rattled = now; s.sfx('rattle'); }
      s.onShake(s.power);
    } else if (this.stand.visible && this.turn.free) {
      this.stir = 1;
      this.jolt = 1;
    }
  }

  updateShaking(dt) {
    const s = this.shaking;
    if (!s?.done) return;                       // still in the air
    s.idle += dt;
    if (s.idle > 3) { s.power = Math.min(1, s.power + dt); s.kick = Math.max(s.kick, 0.5); s.onShake(s.power); }   // nobody gets stuck here
    s.kick *= Math.exp(-dt * 4.5);
    s.phase += dt * 30;
    const a = s.kick * (0.45 + s.power * 0.55), hint = Math.max(0, Math.sin(s.phase / 14)) ** 12 * 0.25 * (1 - s.kick);
    this.gift.rotation.z = Math.sin(s.phase) * 0.12 * (a + hint);
    this.gift.rotation.x = Math.cos(s.phase * 0.8) * 0.05 * (a + hint);
    this.gift.position.y = Math.abs(Math.sin(s.phase * 0.5)) * 0.18 * a;
    this.lid.position.y = GIFT_H + 0.02 + s.power * 0.07 + Math.abs(Math.sin(s.phase)) * 0.06 * a;
    this.inner.intensity = s.power * 14;
    if (s.power === 1) { this.shaking = null; s.done(); }
  }

  async deal({ canvas }) {
    this.front.material.map?.dispose();
    this.front.material.map = this.texture(canvas);
    this.front.material.needsUpdate = true;
    Object.assign(this.turn, { yaw: 0, pitch: 0, vy: 0, held: false, free: false });
    this.card.visible = true;

    // The character ducks back in as the card flies up out of the box.
    this.tween(380, (t) => { this.stand.position.y = GIFT_H + 0.06 - 3.2 * t; this.stand.scale.setScalar(1 - 0.5 * t); }, (t) => t * t).then(() => { this.stand.visible = false; });
    const home = this.cardHome, from = SPOT.clone().setY(1);
    this.wait(350).then(() => this.tween(450, (t) => { this.gift.scale.setScalar(Math.max(0.001, 1 - t)); this.inner.intensity = 10 * (1 - t); }, ease.inOut))
      .then(() => { this.gift.visible = false; });
    await this.tween(900, (t) => {
      this.card.position.lerpVectors(from, home, t);
      this.card.scale.setScalar(0.15 + 0.85 * t);
      this.turn.yaw = (1 - t) * -Math.PI * 4;
    }, ease.out);
    this.turn.yaw = 0; this.turn.free = true; this.turn.since = performance.now();
  }

  get cardHome() {
    return new THREE.Vector3(SPOT.x + Math.sin(VIEW_AZ) * 2.2, 3.5, SPOT.z + Math.cos(VIEW_AZ) * 2.2);
  }

  hide() {
    this.group.visible = this.card.visible = false;
  }

  /* ---------- turning things by hand ---------- */

  grab() { if (this.shaking) { this.shake(); return; } this.turn.held = true; this.turn.vy = 0; }
  drag(dx, dy) {
    const t = this.turn;
    if (!t.held || !t.free) return;
    t.yaw += dx * 0.011; t.vy = dx * 0.011 * 60;
    t.pitch = THREE.MathUtils.clamp(t.pitch + dy * 0.005, -0.5, 0.5);
  }
  release() { this.turn.held = false; this.turn.since = performance.now(); }

  finish() {                                    // the stage is closing: let anything that waits carry on
    this.over = true;
    this.shaking?.done?.(); this.shaking = null;
    this.tweens.forEach((w) => { w.step(1); w.done(); });
    this.tweens.clear();
  }

  // real: the true time since the last frame, so a slow phone drops frames instead of playing in slow motion.
  update(dt, ms, showing, real = dt) {
    this.tweens.forEach((w) => {
      w.t = Math.min(1, w.t + (real * 1000) / w.ms);
      w.step(w.t === 1 ? 1 : w.curve(w.t));
      if (w.t === 1) { this.tweens.delete(w); w.done(); }
    });

    this.dim += ((showing ? 1 : 0) - this.dim) * Math.min(1, dt * 3);
    this.spot.intensity = this.dim * 560;
    this.spot.castShadow = showing;
    if (!showing) return;
    this.updateShaking(real);

    const t = this.turn;
    if (t.free && !t.held) {
      t.yaw += t.vy * dt;
      t.vy *= Math.exp(-dt * 2.6);
      if (Math.abs(t.vy) < 1.2) {               // settle facing you (a card can also settle on its back)
        const step = this.card.visible ? Math.PI : Math.PI * 2;
        const rest = Math.round((t.yaw + t.vy * 0.2) / step) * step;
        t.yaw += (rest - t.yaw) * Math.min(1, dt * 4);
      }
      t.pitch += (0 - t.pitch) * Math.min(1, dt * 4);
    }
    const calm = t.free && !t.held ? Math.min(1, Math.max(0, (ms - t.since) / 1200)) : 0;
    if (this.card.visible) {
      this.card.rotation.set(t.pitch + Math.sin(ms / 1500) * 0.05 * calm, VIEW_AZ + t.yaw + Math.sin(ms / 1900) * 0.13 * calm, 0, 'YXZ');
      if (t.free) { this.card.position.copy(this.cardHome); this.card.position.y += Math.sin(ms / 1300) * 0.03; }
      const a = this.card.rotation.y - VIEW_AZ + this.card.rotation.x * 0.8;
      const slide = THREE.MathUtils.clamp(Math.sin(a), -1, 1);
      this.sheen.map.offset.x = -0.78 + Math.abs(slide) * 1.9;      // facing you: no shine over the words
    } else {
      this.jolt = (this.jolt || 0) * Math.exp(-dt * 5);
      this.stand.rotation.set(t.pitch * 0.4, VIEW_AZ + t.yaw + Math.sin(ms / 1500) * 0.32 * calm, Math.sin(ms / 32) * 0.05 * this.jolt, 'YXZ');
      if (t.free) this.stand.position.y = GIFT_H + 0.06 + Math.sin(ms / 900) * 0.02;
      if (this.snow && this.stand.visible) this.updateSnow(dt, ms);
    }

    if (this.bits.visible) {
      const o = this.tmp ||= new THREE.Object3D();
      let alive = false;
      this.bitV.forEach((b, i) => {
        b.v.y -= 9 * dt; b.v.multiplyScalar(1 - dt * 0.6);
        b.p.addScaledVector(b.v, dt);
        if (b.p.y < 0.05) { b.p.y = 0.05; b.v.set(0, 0, 0); } else { b.r.x += dt * 5; b.r.y += dt * 4; alive = true; }
        o.position.copy(b.p); o.rotation.set(b.r.x, b.r.y, 0); o.updateMatrix(); this.bits.setMatrixAt(i, o.matrix);
      });
      this.bits.instanceMatrix.needsUpdate = alive || this.bits.instanceMatrix.needsUpdate;
    }
  }
}
