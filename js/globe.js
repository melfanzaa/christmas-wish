/* The snow globe around a wish keeper. Used live by js/prize.js and for the card photos by dev/globe.html. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Each wish keeper has three skies and four things from the story (SCENES and THINGS in js/data.js): 48 cards in all.
// top, mid: sky. glow: horizon or aurora colors. snow: ground. rim: light on the glass. base: lacquer.
export const MOOD = {
  elf: {
    night:  { top: '#2A0A10', mid: '#5A1620', snow: '#7E6670', rim: '#FF9C7A', base: '#14432F' },
    aurora: { top: '#1A0A1C', mid: '#3A1234', glow: ['#FF6F8E', '#5FE0A0'], snow: '#75647F', rim: '#FF9DB4', base: '#7A1420' },
    golden: { top: '#2B0B10', mid: '#8A2C20', glow: ['#F28A3C'], snow: '#9C8A98', rim: '#FFB070', base: '#1E5A3C' },
  },
  reindeer: {
    night:  { top: '#07201A', mid: '#12463A', snow: '#5C8C93', rim: '#FFD08A', base: '#5E1418' },
    aurora: { top: '#03161A', mid: '#0B3B40', glow: ['#4FF0A8', '#38B6C8'], snow: '#55808C', rim: '#8CF5CF', base: '#5A3A1C' },
    golden: { top: '#1C190B', mid: '#75561B', glow: ['#F5BC4E'], snow: '#98938F', rim: '#FFD98A', base: '#1D4A3A' },
  },
  santa: {
    night:  { top: '#0A1430', mid: '#1B356B', snow: '#64799F', rim: '#A8CBFF', base: '#6B161A' },
    aurora: { top: '#050D28', mid: '#122A66', glow: ['#4FC8FF', '#8A6BFF'], snow: '#5C6FA6', rim: '#9CD4FF', base: '#233A86' },
    golden: { top: '#13173A', mid: '#70435F', glow: ['#F7A66C'], snow: '#9088A6', rim: '#FFC79A', base: '#7A1A1E' },
  },
  grouch: {
    night:  { top: '#1E1030', mid: '#4A2A66', snow: '#7E6C99', rim: '#FFB0D0', base: '#22304F' },
    aurora: { top: '#140A2A', mid: '#33206A', glow: ['#C07BFF', '#4FE0C8'], snow: '#6C64A0', rim: '#C9A8FF', base: '#4A1F5E' },
    golden: { top: '#24102C', mid: '#85395F', glow: ['#FF9C8C'], snow: '#9A82A6', rim: '#FFB8B0', base: '#33254F' },
  },
};

// Glass centre is at 0. FLOOR is the bottom of the base, SNOW_Y the snow line inside.
export const R = 2.02, INNER = R * 0.965, FLOOR = -2.95, SNOW_Y = -1.18, PLATE_Y = FLOOR + 0.69;

/* ---------- the thing from the story, next to the keeper ---------- */

// Built from the same small cubes as the keepers. x: left to right, y: up, z: towards the viewer.
const CUBE = 0.074;

const THING = {
  tree(put) {
    for (let y = 0; y < 3; y++) for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) put(x, y, z, '#6B4226');
    [[3, 6.2], [8, 5], [13, 3.7]].forEach(([y0, r0], tier) => {
      for (let k = 0; k < 7; k++) {
        const r = r0 * (1 - k / 7.6), y = y0 + k, n = Math.ceil(r);
        for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) {
          const d = Math.hypot(x, z);
          if (d > r || (d < r - 1.6 && k > 0)) continue;
          const tip = d > r - 1, h = Math.abs(x * 7 + z * 13 + y * 5);
          if (tip && k === 1 && h % 4 === 0) put(x, y, z, ['#FF5A4A', '#FFC24D', '#FF9DBB', '#8FD8FF'][(h >> 2) % 4], true);
          else put(x, y, z, tip && k < 2 && h % 3 ? '#F4F8FC' : (x + z + y + tier) % 2 ? '#1F7A4C' : '#2B8F5B');
        }
      }
    });
    [[0, 20], [0, 21], [0, 22], [-1, 21], [1, 21]].forEach(([x, y]) => put(x, y, 0, '#FFD35C', true));
  },
  cabin(put) {
    const X = 6, Z = 5, H = 8;
    for (let y = 0; y < H; y++) for (let x = -X; x <= X; x++) for (let z = -Z; z <= Z; z++) {
      if (Math.abs(x) < X && Math.abs(z) < Z) continue;
      const front = z === Z;
      if (front && x >= 1 && x <= 4 && y < 6) { put(x, y, z, x === 4 && y === 3 ? '#E9A93A' : '#7E1F1A'); continue; }
      if (front && x >= -4 && x <= -1 && y >= 3 && y <= 6) { put(x, y, z, '#FFD274', true); continue; }
      if (x === -X && Math.abs(z) < 2 && y >= 3 && y <= 5) { put(x, y, z, '#FFD274', true); continue; }
      put(x, y, z, y % 2 ? '#8A5733' : '#A56B40');
    }
    for (let k = 0; k <= X + 1; k++) for (let z = -Z - 1; z <= Z + 1; z++) for (const s of [-1, 1]) {
      const x = s * (X + 1 - k);
      put(x, H + k, z, '#F4F8FC');
      if (Math.abs(z) === Z) for (let y = H; y < H + k; y++) put(x, y, z, '#A56B40');
      else if (k) put(x, H + k - 1, z, '#DCE6F0');
    }
    for (let y = H + 2; y < H + 9; y++) for (let x = 3; x <= 5; x++) for (let z = -3; z <= -1; z++) put(x, y, z, y === H + 8 ? '#F4F8FC' : '#8E3B30');
  },
  mailbox(put) {
    for (let y = 0; y < 11; y++) for (let x = -1; x <= 0; x++) for (let z = -1; z <= 0; z++) put(x, y, z, '#7A4E2E');
    for (let y = 0; y < 8; y++) for (let x = -4; x <= 4; x++) for (let z = -5; z <= 5; z++) {
      if (y > 4 && Math.abs(x) > 4 - (y - 4) * (y > 6 ? 1.1 : 0.6)) continue;                       // round top
      const top = y === 7 || (y === 6 && Math.abs(x) > 1) || (y === 5 && Math.abs(x) > 3);
      put(x, 11 + y, z, top ? '#F4F8FC' : z === 5 ? '#8E1F1A' : '#D63A30');
    }
    for (let x = -3; x <= 2; x++) for (let y = 1; y <= 4; y++) for (let z = 6; z <= 7; z++) put(x, 12 + y, z, (z === 7 && y === 2 + Math.abs(x + 0.5 | 0) % 3) ? '#E8463C' : '#FFF6DF');   // a letter
    for (let y = 0; y < 5; y++) put(5, 14 + y, 2, '#FFC24D', true);
    for (let z = 0; z < 3; z++) for (let y = 3; y < 5; y++) put(5, 14 + y, 2 - z, '#FFC24D', true);
  },
  lantern(put) {
    const iron = '#39434F';
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) { put(x, 0, z, iron); if (Math.abs(x) < 2 && Math.abs(z) < 2) put(x, 1, z, iron); }
    for (let y = 2; y < 15; y++) for (let x = -1; x <= 0; x++) for (let z = -1; z <= 0; z++) put(x, y, z, (y >> 1) % 2 ? '#D63A30' : '#F4F8FC');
    for (let x = -4; x <= 3; x++) for (let z = -4; z <= 3; z++) {
      const ex = x === -4 || x === 3, ez = z === -4 || z === 3;
      put(x, 15, z, iron);
      for (let y = 16; y < 22; y++) { if (ex && ez) put(x, y, z, iron); else if (ex || ez) put(x, y, z, y > 20 ? '#FFE9A8' : '#FFC65A', true); }
      put(x, 22, z, iron); put(x, 23, z, '#F4F8FC');
      if (!ex && !ez) put(x, 24, z, '#F4F8FC');
    }
    for (const [x, y] of [[-3, 13], [-2, 13], [-3, 12], [2, 13], [1, 13], [2, 12], [-1, 13], [0, 13]]) put(x, y, 1, '#2B8F5B');
  },
};

function buildThing(kind) {
  const g = new THREE.Group(), seen = new Map();
  THING[kind]((x, y, z, color, lit = false) => seen.set(`${x},${y},${z}`, [x, y, z, color, lit]));
  const all = [...seen.values()], m = new THREE.Matrix4(), col = new THREE.Color();
  [false, true].forEach((lit) => {
    const some = all.filter((c) => c[4] === lit);
    if (!some.length) return;
    const mesh = new THREE.InstancedMesh(new RoundedBoxGeometry(1, 1, 1, 1, 0.11), lit
      ? new THREE.MeshStandardMaterial({ roughness: 0.5, emissive: '#FFFFFF', emissiveIntensity: 1 })
      : new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.5, clearcoatRoughness: 0.3 }), some.length);
    if (lit) mesh.material.onBeforeCompile = (s) => {          // each lit cube glows in its own color
      s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor.rgb * vColor.rgb * 0.95; diffuseColor.rgb *= 0.25;');
    };
    some.forEach(([x, y, z, c], i) => {
      m.makeScale(CUBE, CUBE, CUBE).setPosition(x * CUBE, (y + 0.5) * CUBE, z * CUBE);
      mesh.setMatrixAt(i, m); mesh.setColorAt(i, col.set(c));
    });
    mesh.castShadow = mesh.receiveShadow = !lit;
    mesh.frustumCulled = false;
    g.add(mesh);
  });
  return g;
}

// Where each one stands: behind the keeper's free hand, far enough out to be seen.
const PLACE = {
  tree: { x: -1.0, z: -0.42, turn: 0.2, size: 0.98 },
  cabin: { x: -0.94, z: -0.5, turn: 0.3, size: 1 },
  mailbox: { x: -1.08, z: 0.2, turn: 0.35, size: 0.92 },
  lantern: { x: -1.1, z: -0.1, turn: 0.2, size: 0.95 },
};

export function buildGlobe(id, figure, scene = 'night', thing = 'tree') {
  const mood = MOOD[id][scene], group = new THREE.Group();
  const add = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  const lathe = (pts) => new THREE.LatheGeometry(pts.map((q) => new THREE.Vector2(...q)), 128);

  // Base: lacquer and gold, with a plate for the name
  const gold = new THREE.MeshStandardMaterial({ color: '#E0A544', metalness: 1, roughness: 0.2 });
  const lacquer = new THREE.MeshPhysicalMaterial({ color: mood.base, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 });
  add(lathe([[0, FLOOR], [1.98, FLOOR], [2.04, FLOOR + 0.05], [2.04, FLOOR + 0.13], [1.96, FLOOR + 0.2], [0, FLOOR + 0.2]]), gold);
  add(lathe([[1.9, FLOOR + 0.18], [1.86, FLOOR + 0.5], [1.74, FLOOR + 0.95], [1.62, FLOOR + 1.28], [0, FLOOR + 1.28]]), lacquer);
  add(lathe([[0, FLOOR + 1.24], [1.64, FLOOR + 1.24], [1.7, FLOOR + 1.29], [1.7, FLOOR + 1.37], [1.62, FLOOR + 1.44], [1.36, FLOOR + 1.46], [0, FLOOR + 1.46]]), gold);
  const plate = add(new RoundedBoxGeometry(2.1, 0.56, 0.12, 4, 0.05),
    new THREE.MeshStandardMaterial({ color: '#F0BE62', metalness: 0.35, roughness: 0.45, emissive: '#C98A2C', emissiveIntensity: 0.5 }), 0, PLATE_Y, 1.86);
  plate.rotation.x = -0.2;

  // Snow inside
  const pts = [], edgeR = Math.sqrt(INNER * INNER - SNOW_Y * SNOW_Y);
  for (let i = 0; i <= 24; i++) { const k = i / 24; pts.push([edgeR * k, SNOW_Y + 0.16 * Math.cos(k * Math.PI / 2)]); }
  for (let i = 1; i <= 12; i++) { const a = Math.asin(SNOW_Y / INNER) - (i / 12) * 0.75; pts.push([Math.cos(a) * INNER, Math.sin(a) * INNER]); }
  add(lathe(pts), new THREE.MeshStandardMaterial({ color: '#F2F5FA', roughness: 0.9, side: THREE.DoubleSide })).castShadow = false;

  figure.material.roughness = 0.38;
  figure.scale.setScalar(1.04);
  figure.position.set(id === 'santa' ? 0.14 : 0.3, SNOW_Y - 0.12, 0);
  figure.rotation.y = -0.2;
  const at = PLACE[thing], extra = buildThing(thing);
  extra.position.set(at.x, SNOW_Y - 0.02, at.z);
  extra.rotation.y = at.turn;
  extra.scale.setScalar(at.size);
  group.add(figure, extra);

  // Glass: only its reflections are drawn, brighter towards the edge like real thin glass.
  const glass = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 64), new THREE.MeshPhysicalMaterial({
    color: '#000000', roughness: 0.02, metalness: 0, ior: 1.6, envMapIntensity: 1.6, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  const edge = new THREE.Mesh(new THREE.SphereGeometry(R * 1.001, 96, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color(mood.rim) } },
    vertexShader: 'varying vec3 n;varying vec3 v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader: 'uniform vec3 c;varying vec3 n;varying vec3 v;void main(){float f=pow(1.-max(dot(n,v),0.),3.2);gl_FragColor=vec4(c*f*.55,1.);}' }));
  group.add(glass, edge);
  return { group, plate, glass };
}
