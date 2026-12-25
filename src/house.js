// Builds the house from layout.js: floors, walls, furniture, a glowing ring per game, the trophy
// shelf and whatever has been bought.
import * as THREE from 'three';
import * as T from './textures.js';
import { HW, HD, ROOMS, GAMES, WALLS } from './layout.js';
import { base, std, texMat, rep, scaleUV, fire, dogBed, rugMesh, sofa, lamp, bookshelf, plant, sun, grassBlades, tree, flowers, christmasTree } from './furniture.js';

const WALL_H = 0.85, OUTER_H = 2.3;

function picture(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function panel(R, tex, w, h, x, y, z, glow = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), std(glow ? { color: 0x000000, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: glow } : { map: tex, roughness: 0.8 }));
  m.position.set(x, y, z); R.group.add(m);
  return m;
}
function paw(g, x, y, s) {
  g.beginPath(); g.ellipse(x, y + s * 0.35, s * 0.5, s * 0.4, 0, 0, 7); g.fill();
  for (const [dx, dy] of [[-0.6, -0.15], [-0.22, -0.5], [0.22, -0.5], [0.6, -0.15]]) { g.beginPath(); g.arc(x + dx * s, y + dy * s, s * 0.2, 0, 7); g.fill(); }
}
const text = (g, str, x, y, size, color) => { g.font = `${size}px 'Lilita One', sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(str, x, y); };

function shell(R) {
  const floor = (id, mat) => {
    const r = ROOMS.find((q) => q.id === id), w = r.x1 - r.x0, d = r.z1 - r.z0;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    m.rotation.x = -Math.PI / 2; m.position.set((r.x0 + r.x1) / 2, 0, (r.z0 + r.z1) / 2); m.receiveShadow = true;
    R.group.add(m);
  };
  const oak = T.planks({}), dark = T.planks({ key: 'dark', light: 0x7a5030, dark: 0x432a18, seed: 31 });
  floor('kitchen', texMat(rep(T.tiles(), 2.5, 2)));
  floor('living', texMat(rep(oak, 2.5, 3.4)));
  floor('playroom', texMat(rep(oak, 2.5, 3.4)));
  floor('study', texMat(rep(dark, 2.5, 3.4)));
  floor('arcade', texMat(rep(T.fabric({ tint: 0x54448c, key: 'carpet' }), 4, 3.2)));
  floor('garden', texMat(rep(T.lawn(), 1.5, 1.2)));

  const plaster = T.plaster({ tint: 0xe7dccb });
  const wall = (o, h, mat, cap = true) => {
    const w = o.x1 - o.x0, d = o.z1 - o.z0;
    const m = R.box(w, h, d, texMat(rep(mat, 1, 1), { roughness: 0.92 }), (o.x0 + o.x1) / 2, h / 2, (o.z0 + o.z1) / 2);
    scaleUV(m.geometry, Math.max(w, d) / 2.4, h / 2.4);
    if (cap) R.box(w + 0.04, 0.04, d + 0.04, capMat, (o.x0 + o.x1) / 2, h + 0.02, (o.z0 + o.z1) / 2);
  };
  const capMat = std({ color: 0xf4efe4, roughness: 0.6 });
  for (const w of WALLS) { wall(w, WALL_H, plaster); R.solid(w.x0, w.z0, w.x1, w.z1); }
  // outer walls: the back is tall, the front is only a kerb so you can look in
  wall({ x0: -HW - 0.12, z0: -HD - 0.12, x1: 2.5, z1: -HD }, OUTER_H, plaster);
  wall({ x0: -HW - 0.12, z0: -HD, x1: -HW, z1: HD + 0.12 }, 1.5, plaster);
  wall({ x0: HW, z0: 0, x1: HW + 0.12, z1: HD + 0.12 }, 1.5, plaster);
  wall({ x0: -HW, z0: HD, x1: HW, z1: HD + 0.12 }, 0.12, plaster, false);

  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), std({ color: 0x39492f, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.03; ground.receiveShadow = true; R.group.add(ground);
}

function kitchen(R) {
  const top = texMat(rep(T.planks({ key: 'top', light: 0xa9743f, dark: 0x6a4322, rows: 3 }), 1, 0.3)), front = std({ color: 0x3f6b62, roughness: 0.55 });
  R.box(3.4, 0.86, 0.56, front, -5.0, 0.43, -HD + 0.3); R.box(3.46, 0.05, 0.62, top, -5.0, 0.885, -HD + 0.32);
  const brass = std({ color: 0xc9a24a, metalness: 1, roughness: 0.3 });
  for (let i = 0; i < 6; i++) {
    const x = -6.7 + (i + 0.5) * (3.4 / 6);
    R.box(0.14, 0.02, 0.03, brass, x, 0.72, -HD + 0.6);
    if (i) R.box(0.015, 0.74, 0.01, std({ color: 0x2c4d46 }), x - 1.7 / 6, 0.43, -HD + 0.585, { cast: false });
  }
  R.solid(-6.75, -HD, -3.25, -HD + 0.62);
  R.box(0.66, 1.75, 0.62, std({ color: 0xc7332f, roughness: 0.3 }), -7.12, 0.875, -HD + 0.33, { round: 0.08 }); // fridge, collar red
  R.box(0.03, 0.4, 0.05, std({ color: 0xdddddd, metalness: 0.9, roughness: 0.3 }), -6.88, 1.2, -HD + 0.66);
  R.solid(-7.5, -HD, -6.78, -HD + 0.66);
  // the biscuit jar
  const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.36, 24), std({ color: 0xf3ead8, roughness: 0.35 })); jar.position.set(-5, 1.09, -HD + 0.34); jar.castShadow = true;
  const lid = new THREE.Mesh(new THREE.SphereGeometry(0.18, 24, 10, 0, 7, 0, 1.4), std({ color: 0xc7332f, roughness: 0.4 })); lid.scale.y = 0.5; lid.position.set(-5, 1.27, -HD + 0.34);
  R.group.add(jar, lid);
  panel(R, picture(256, 128, (g) => { g.fillStyle = '#f3ead8'; g.fillRect(0, 0, 256, 128); text(g, 'BISCUITS', 128, 66, 54, '#7a2c22'); }), 0.24, 0.12, -5, 1.1, -HD + 0.535);
  // window over the counter
  panel(R, picture(256, 192, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#8fc4ea'); s.addColorStop(1, '#f6dfb0'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = '#4f7f45'; g.beginPath(); g.ellipse(60, 200, 130, 60, 0, 0, 7); g.ellipse(210, 205, 110, 70, 0, 0, 7); g.fill();
    g.fillStyle = '#f7f3e8'; g.fillRect(0, 0, w, 10); g.fillRect(0, h - 10, w, 10); for (const x of [0, w / 2 - 5, w - 10]) g.fillRect(x, 0, 10, h); g.fillRect(0, h / 2 - 5, w, 10);
  }), 1.4, 0.95, -5, 1.65, -HD + 0.01, 0.9);
  for (const [x, c] of [[-3.75, 0x4f86b8], [-3.3, 0xb8894f]]) { // water and food
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.09, 24), std({ color: 0xd8d8d8, metalness: 0.8, roughness: 0.3 })); bowl.position.set(x, 0.045, -2.95); bowl.castShadow = true;
    const fill = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), std({ color: c, roughness: x < -3.5 ? 0.05 : 1 })); fill.rotation.x = -Math.PI / 2; fill.position.set(x, 0.092, -2.95);
    R.group.add(bowl, fill);
  }
}

function living(R, save) {
  const stone = texMat(T.stone({}), { roughness: 0.9 }), z = -HD, x = -1.5;
  R.box(0.34, 1.15, 0.42, stone, x - 0.58, 0.575, z + 0.21); R.box(0.34, 1.15, 0.42, stone, x + 0.58, 0.575, z + 0.21);
  R.box(1.5, 0.3, 0.42, stone, x, 1.0, z + 0.21); R.box(0.84, 0.86, 0.04, std({ color: 0x0b0806, roughness: 1 }), x, 0.43, z + 0.03);
  R.box(1.7, 0.08, 0.54, texMat(rep(T.planks({ key: 'mantel', light: 0x7a4e2c, dark: 0x3d2414, rows: 2 }), 0.4, 0.3)), x, 1.19, z + 0.26);
  R.box(1.8, 0.04, 0.4, stone, x, 0.02, z + 0.6);
  R.box(0.9, 1.1, 0.3, stone, x, 1.77, z + 0.15);
  fire(R, x, 0, z + 0.22, 1);
  R.solid(x - 0.8, z, x + 0.8, z + 0.52);
  const royal = save.owned.includes('bed');
  dogBed(R, x, -2.75, royal ? 0x2a4fa8 : 0x7b3b2a);
  if (royal) {
    const gold = new THREE.Mesh(new THREE.TorusGeometry(0.53, 0.035, 10, 44), std({ color: 0xd9a520, metalness: 0.9, roughness: 0.35 }));
    gold.rotation.x = -Math.PI / 2; gold.scale.y = 0.8; gold.position.set(x, 0.1, -2.75); R.group.add(gold);
  }

  // old TV with a tiny Christmas scene
  const wood = std({ color: 0x5a3820, roughness: 0.55 });
  R.box(1.0, 0.42, 0.42, wood, 0.3, 0.21, z + 0.26); R.box(0.78, 0.56, 0.4, wood, 0.3, 0.7, z + 0.26, { round: 0.05 });
  const tv = picture(64, 48, (g) => {
    g.fillStyle = '#1b2350'; g.fillRect(0, 0, 64, 48); g.fillStyle = '#e9eefc'; g.fillRect(0, 38, 64, 10);
    for (let i = 0; i < 26; i++) g.fillRect((i * 23) % 64, (i * 13) % 36, 1, 1);
    g.fillStyle = '#2f8a48'; for (let i = 0; i < 6; i++) g.fillRect(40 - i * 2, 12 + i * 4, 4 + i * 4, 4);
    g.fillStyle = '#ffd34d'; g.fillRect(40, 8, 4, 4); g.fillStyle = '#ff5050'; [[38, 20], [44, 26], [36, 30], [48, 33]].forEach(([a, b]) => g.fillRect(a, b, 2, 2));
    g.fillStyle = '#111'; g.fillRect(12, 32, 14, 6); g.fillRect(24, 28, 6, 6); g.fillRect(12, 38, 2, 4); g.fillRect(24, 38, 2, 4); g.fillStyle = '#e02020'; g.fillRect(23, 33, 2, 3);
  });
  tv.magFilter = THREE.NearestFilter;
  panel(R, tv, 0.54, 0.42, 0.24, 0.7, z + 0.465, 1.2);
  R.solid(-0.22, z, 0.82, z + 0.5);

  // trophy shelf above the TV: one cup for every trophy won
  const shelf = texMat(rep(T.planks({ key: 'shelf', light: 0x6e4a2e, dark: 0x3a2516, rows: 4 }), 0.6, 0.2)), PER = 13;
  for (let i = 0; i < 3; i++) R.box(1.5, 0.03, 0.17, shelf, 0.3, 1.14 + i * 0.32, z + 0.09);
  const n = save.earned.length, gold = std({ color: 0xe4b54a, metalness: 0.9, roughness: 0.25 }), o = new THREE.Object3D();
  const cup = new THREE.InstancedMesh(new THREE.LatheGeometry([[0, 0], [0.035, 0], [0.035, 0.015], [0.01, 0.03], [0.01, 0.07], [0.03, 0.09], [0.042, 0.16], [0.037, 0.16], [0.02, 0.1], [0, 0.09]].map(([a, b]) => new THREE.Vector2(a, b)), 14), gold, Math.max(1, n));
  cup.count = n; cup.castShadow = true;
  for (let i = 0; i < n; i++) { o.position.set(0.3 - 0.67 + (i % PER) * (1.34 / (PER - 1)), 1.155 + (2 - Math.floor(i / PER)) * 0.32, z + 0.1); o.updateMatrix(); cup.setMatrixAt(i, o.matrix); }
  R.group.add(cup);

  // pinboard
  R.box(1.06, 0.8, 0.04, wood, 1.8, 1.3, z + 0.02);
  panel(R, picture(512, 384, (g, w, h) => {
    g.fillStyle = '#b98a55'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1500; i++) { g.fillStyle = i % 2 ? '#a5763f' : '#cda06c'; g.fillRect((i * 97) % w, (i * 57) % h, 3, 3); }
    [[90, 100, -0.1, '#c9dff2'], [250, 90, 0.06, '#f5d9c3'], [415, 110, -0.04, '#d8ecc9'], [120, 270, 0.08, '#f3e6a8'], [290, 260, -0.07, '#e5d3f0'], [430, 285, 0.1, '#f7c9c9']].forEach(([x, y, a, c]) => {
      g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = '#fff'; g.fillRect(-58, -62, 116, 128); g.fillStyle = c; g.fillRect(-50, -54, 100, 92);
      g.fillStyle = '#17161b'; paw(g, 0, -6, 34); g.fillStyle = '#c81d1d'; g.beginPath(); g.arc(0, -62, 7, 0, 7); g.fill(); g.restore();
    });
  }), 0.98, 0.72, 1.8, 1.3, z + 0.045);
  plant(R, 2.2, -0.35, 0.7);
}

function arcade(R) {
  const cabinet = (x, color, title, draw) => {
    const m = std({ color, roughness: 0.5 }), black = std({ color: 0x141217, roughness: 0.6 }), z = 0.42;
    R.box(0.78, 1.0, 0.6, m, x, 0.5, z, { round: 0.02 }); R.box(0.78, 0.86, 0.36, m, x, 1.36, z - 0.12, { round: 0.02 });
    R.box(0.74, 0.06, 0.26, black, x, 1.0, z + 0.2).rotation.x = 0.2;
    for (const [dx, c] of [[0.08, 0xff4040], [0.18, 0xffd040], [0.28, 0x40c0ff]]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 14), std({ color: c, emissive: c, emissiveIntensity: 0.5 })); b.position.set(x + dx, 1.045, z + 0.22); R.group.add(b); }
    const stick = new THREE.Mesh(new THREE.SphereGeometry(0.035, 14, 10), std({ color: 0xc81d1d, roughness: 0.3 })); stick.position.set(x - 0.18, 1.12, z + 0.2); R.group.add(stick);
    const s = picture(96, 72, draw); s.magFilter = THREE.NearestFilter;
    panel(R, s, 0.62, 0.46, x, 1.3, z + 0.065, 1.1);
    panel(R, picture(512, 128, (g, w, h) => { g.fillStyle = '#1a1026'; g.fillRect(0, 0, w, h); text(g, title, w / 2, h / 2 + 4, 74, '#ffd66b'); }), 0.7, 0.17, x, 1.67, z + 0.065, 1.2);
    R.solid(x - 0.39, 0.06, x + 0.39, z + 0.32);
  };
  const dog = (g, x, y) => { g.fillStyle = '#17161b'; g.fillRect(x, y, 20, 9); g.fillRect(x + 17, y - 6, 9, 9); g.fillRect(x + 1, y + 9, 3, 6); g.fillRect(x + 15, y + 9, 3, 6); g.fillRect(x - 4, y - 3, 4, 3); g.fillStyle = '#e02020'; g.fillRect(x + 16, y + 1, 3, 4); };
  cabinet(-6.5, 0x7a1f3a, 'SPOT-LIGHT', (g) => { g.fillStyle = '#c89660'; g.fillRect(0, 0, 96, 72); g.fillStyle = '#8e2b2b'; g.fillRect(18, 16, 60, 42); dog(g, 24, 32); g.fillStyle = '#ff3030'; g.fillRect(68, 40, 5, 5); });
  cabinet(-5, 0x1f4f7a, 'APPORTEERT', (g) => { g.fillStyle = '#8fd0f0'; g.fillRect(0, 0, 96, 72); g.fillStyle = '#4f9a45'; g.fillRect(0, 52, 96, 20); dog(g, 24, 38); g.fillStyle = '#d8e84a'; g.fillRect(70, 18, 5, 5); });
  const neon = new THREE.PointLight(0xb060ff, 5, 5, 1.8); neon.position.set(-5.4, 1.8, 1.7); R.group.add(neon);
  plant(R, -7.05, 3.4, 0.8);
}

function playroom(R, save) {
  rugMesh(R, 0, 2.3, 2.9, 1.9, T.rug({}));
  sofa(R, 0.9, 2.38, 0.1, 0x50634f);
  // the laser pointer, on a little stand, aimed at the ring
  const metal = std({ color: 0x9aa0a8, metalness: 0.9, roughness: 0.3 });
  const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.34, 18), metal); pen.position.set(1.85, 0.62, 3.35); pen.rotation.set(0.35, 0, 1.15); pen.castShadow = true;
  R.group.add(pen); R.box(0.36, 0.5, 0.36, std({ color: 0xb98a52, roughness: 0.7 }), 1.9, 0.25, 3.38, { round: 0.03 });
  R.solid(1.7, 3.18, 2.1, 3.58);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 6), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.45 })), a = new THREE.Vector3(1.7, 0.56, 3.3), b = new THREE.Vector3();
  const dot = new THREE.Mesh(new THREE.CircleGeometry(0.035, 18), new THREE.MeshBasicMaterial({ color: 0xff4040 })); dot.rotation.x = -Math.PI / 2;
  R.group.add(beam, dot);
  R.updaters.push((dt, t) => {
    b.set(0.55 * Math.cos(t * 0.7), 0.02, 2.3 + 0.35 * Math.sin(t * 1.1)); dot.position.copy(b);
    beam.position.copy(a).add(b).multiplyScalar(0.5); beam.scale.y = a.distanceTo(b); beam.quaternion.setFromUnitVectors(beam.up, b.clone().sub(a).normalize());
  });
  if (save.owned.includes('tree')) christmasTree(R, -1.65, 0.95);
  if (save.owned.includes('rope')) {
    const rope = std({ color: 0xe9e0cc, roughness: 1 }), g = new THREE.Group(); g.position.set(-1.7, 0.04, 3.2); g.rotation.y = 0.5; R.group.add(g);
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(i % 8 ? 0.032 : 0.055, 12, 8), i % 3 ? rope : std({ color: 0xc81d1d, roughness: 1 })); m.position.x = (i - 4) * 0.05; m.castShadow = true; g.add(m); }
  }
}

function study(R) {
  const wood = texMat(rep(T.planks({ key: 'desk', light: 0x8a5a34, dark: 0x4a2e18, rows: 3 }), 0.8, 0.4));
  R.box(1.7, 0.05, 0.66, wood, 5.4, 0.74, 0.46); for (const dx of [-0.78, 0.78]) R.box(0.06, 0.72, 0.6, wood, 5.4 + dx, 0.36, 0.46);
  R.solid(4.55, 0.06, 6.25, 0.8);
  const steel = std({ color: 0x33363c, metalness: 0.8, roughness: 0.35 });
  const mic = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.1, 6, 16), std({ color: 0xb8bcc4, metalness: 0.9, roughness: 0.35 })); mic.position.set(5.0, 1.04, 0.5); mic.castShadow = true;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 8), steel); pole.position.set(5.0, 0.88, 0.5); R.group.add(mic, pole);
  R.box(0.18, 0.02, 0.18, steel, 5.0, 0.775, 0.5);
  R.box(0.8, 0.5, 0.04, steel, 5.7, 1.08, 0.34);
  panel(R, picture(256, 160, (g, w, h) => {
    g.fillStyle = '#fff6e4'; g.fillRect(0, 0, w, h); g.fillStyle = '#c81d1d'; for (let i = 0; i < 24; i++) { const a = 10 + 40 * Math.abs(Math.sin(i * 1.3) * Math.sin(i * 0.4)); g.fillRect(14 + i * 9.6, 60 - a / 2, 5, a); }
    text(g, '“Is that a biscuit?”', w / 2, 122, 25, '#2a1c14');
  }), 0.74, 0.44, 5.7, 1.08, 0.365, 0.75);
  rugMesh(R, 5, 2.1, 2.4, 1.5, T.rug({ key: 'studyrug', field: 0x2f5a3a, border: 0x7a1f22, accent: 0xe8d9b0, seed: 8 }));
  bookshelf(R, HW, 1.2, 2.9);
  lamp(R, 7.1, 3.5);
  plant(R, 6.95, 0.5, 0.9);
}

function garden(R, q) {
  const wood = texMat(rep(T.planks({ key: 'fence', light: 0x8a6a48, dark: 0x5a4028, rows: 6 }), 0.3, 1), { roughness: 0.9 });
  for (let x = 2.65; x < HW + 0.05; x += 0.16) R.box(0.13, 1.3, 0.025, wood, x, 0.65, -HD - 0.04);
  for (let z = -HD; z < 0; z += 0.16) R.box(0.025, 1.3, 0.13, wood, HW + 0.05, 0.65, z);
  grassBlades(R, q.grass, 2.6, -HD, HW, -0.1);
  tree(R, 6.75, -3.2);
  R.box(1.9, 0.16, 0.5, std({ color: 0x3b2a1c, roughness: 1 }), 4.1, 0.08, -HD + 0.3, { round: 0.03 });
  flowers(R, 4.1, -HD + 0.3, 1.8, 0.4);
  R.solid(3.15, -HD, 5.05, -HD + 0.55);
}

function lights(R) {
  const n = 60, cols = [0xffc870, 0xff5050, 0x60a0ff, 0x70ff90].map((c) => new THREE.Color(c).multiplyScalar(2.5));
  const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.028, 8, 6), new THREE.MeshBasicMaterial(), n), o = new THREE.Object3D(), c = new THREE.Color();
  const at = (t) => new THREE.Vector3(-HW + 0.1 + t * (HW + 2.4), 2.22 - 0.16 * Math.abs(Math.sin(t * Math.PI * 7)), -HD + 0.05);
  for (let i = 0; i < n; i++) { o.position.copy(at(i / (n - 1))); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
  R.group.add(m, new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 90 }, (_, i) => at(i / 89))), 180, 0.006, 5), std({ color: 0x1c3020 })));
  R.updaters.push((dt, t) => { for (let i = 0; i < n; i++) m.setColorAt(i, c.copy(cols[i % 4]).multiplyScalar(0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * (1 + (i % 5) * 0.3) + i)))); m.instanceColor.needsUpdate = true; });
}

function rings(R) {
  const glow = (color) => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, toneMapped: false });
  R.rings = GAMES.map((g) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.44, 0.5, 48), glow(0xffa51f)); ring.rotation.x = -Math.PI / 2; ring.position.set(g.x, 0.035, g.z); ring.renderOrder = 1;
    const tex = picture(512, 96, (c, w, h) => {
      c.font = "54px 'Lilita One', sans-serif"; const tw = Math.min(w - 8, c.measureText(g.name).width + 56);
      c.fillStyle = 'rgba(24,18,14,.82)'; c.beginPath(); c.roundRect((w - tw) / 2, 6, tw, h - 12, 42); c.fill(); text(c, g.name, w / 2, h / 2 + 2, 54, '#fff3da');
    });
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, toneMapped: false })); label.scale.set(1.5, 0.28, 1); label.position.set(g.x, 0.36, g.z + 0.75); label.renderOrder = 2;
    R.group.add(ring, label);
    return { id: g.id, ring };
  });
}

export function buildHouse(q, save) {
  const R = base('house', HW, HD, q);
  shell(R); kitchen(R); living(R, save); arcade(R); playroom(R, save); study(R); garden(R, q);
  if (save.owned.includes('lights')) lights(R);
  rings(R);
  const s = sun(R, q); s.position.set(-5, 9, 6.5); s.color.setHex(0xffe2b8); s.intensity = 2.5;
  R.group.add(new THREE.HemisphereLight(0xdfe8f2, 0x6a4a36, 0.7));
  R.setTime('evening');
  return R;
}
