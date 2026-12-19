/* The snow globe around a wish keeper. Used live by js/prize.js and for the card photos by dev/globe.html. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Each wish keeper has its own night.
export const MOOD = {
  elf:      { top: '#2A0A10', mid: '#5A1620', snow: '#7E6670', rim: '#FF9C7A', base: '#14432F' },
  reindeer: { top: '#07201A', mid: '#12463A', snow: '#5C8C93', rim: '#FFD08A', base: '#5E1418' },
  santa:    { top: '#0A1430', mid: '#1B356B', snow: '#64799F', rim: '#A8CBFF', base: '#6B161A' },
  grouch:   { top: '#1E1030', mid: '#4A2A66', snow: '#7E6C99', rim: '#FFB0D0', base: '#22304F' },
};

// Glass centre is at 0. FLOOR is the bottom of the base, SNOW_Y the snow line inside.
export const R = 2.02, INNER = R * 0.965, FLOOR = -2.95, SNOW_Y = -1.18, PLATE_Y = FLOOR + 0.69;

export function buildGlobe(id, figure) {
  const mood = MOOD[id], group = new THREE.Group();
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
  figure.position.set(id === 'elf' ? 0.02 : 0, SNOW_Y - 0.12, 0);
  figure.rotation.y = -0.2;
  group.add(figure);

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
