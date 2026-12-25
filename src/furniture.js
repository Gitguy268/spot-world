// Furniture, taken from Spot-light HD's rooms.js. Every piece adds its meshes to R.group and its
// footprint to R.colliders, so Spot walks around it.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import * as T from './textures.js';

const TAU = Math.PI * 2;
const rng = (seed) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };

// Shared scaffolding: a room object with helpers for boxes, colliders and lights.
export function base(name, hw, hd, q) {
  const group = new THREE.Group();
  group.name = name;
  const R = {
    name, group, hw, hd, q, colliders: [], occluders: [], areas: [], floor: 'wood', bed: null, spawn: { x: -1.5, z: 0.8 },
    lights: [], updaters: [], timeHooks: [], outdoor: false, background: new THREE.Color(0x1a1714),
    // surface underfoot: the last matching area wins, else the room's floor
    surface(x, z) { for (let i = this.areas.length - 1; i >= 0; i--) { const a = this.areas[i]; if (x > a.x0 && x < a.x1 && z > a.z0 && z < a.z1) return a.kind; } return this.floor; },
    update(dt, t) { for (const u of this.updaters) u(dt, t); },
    setTime(time) { for (const h of this.timeHooks) h(time); },
    dispose() {
      group.traverse(o => { o.geometry?.dispose(); const m = o.material; (Array.isArray(m) ? m : m ? [m] : []).forEach(x => x.dispose()); });
    },
  };
  R.box = (w, h, d, mat, x, y, z, { round = 0, cast = true, receive = true, parent = group, laser = true } = {}) => {
    const geo = round ? new RoundedBoxGeometry(w, h, d, 3, round) : new THREE.BoxGeometry(w, h, d);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = receive; m.userData.laser = laser;
    parent.add(m);
    return m;
  };
  // an obstacle Spot walks around; h > 0.5 also blocks his line of sight
  R.solid = (x0, z0, x1, z1, h = 0.8) => { R.colliders.push({ x0, z0, x1, z1 }); if (h > 0.5) R.occluders.push({ x0, z0, x1, z1, h }); };
  R.area = (kind, x0, z0, x1, z1) => R.areas.push({ kind, x0, z0, x1, z1 });
  return R;
}

export const std = (o) => new THREE.MeshStandardMaterial(o);
export const phys = (o) => new THREE.MeshPhysicalMaterial(o);
export function texMat(t, extra = {}, repeat) {
  if (repeat) for (const m of [t.map, t.normalMap, t.roughnessMap]) if (m) { m.repeat.set(...repeat); }
  return std({ map: t.map, normalMap: t.normalMap, roughnessMap: t.roughnessMap, roughness: t.roughnessMap ? 1 : 0.85, ...extra });
}
// clone a texture set with its own repeat, so two meshes can tile the same canvas differently
export function rep(t, x, y) {
  const c = (m) => { if (!m) return null; const n = m.clone(); n.repeat.set(x, y); n.needsUpdate = true; return n; };
  return { map: c(t.map), normalMap: c(t.normalMap), roughnessMap: c(t.roughnessMap) };
}

export function floorPlane(R, w, d, mat) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.userData.laser = true; m.userData.floor = true;
  R.group.add(m);
  return m;
}

export function scaleUV(geo, sx, sy) { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * sx, uv.getY(i) * sy); uv.needsUpdate = true; }

// Fire: logs, layered flame sprites that flicker, embers and a warm light that breathes.
export function fire(R, x, y, z, scale = 1) {
  const g = new THREE.Group(); g.position.set(x, y, z); R.group.add(g);
  const logMat = texMat(T.bark(), { roughness: 0.95 });
  for (const [a, dz] of [[0.3, -0.05], [-0.4, 0.05], [1.3, 0]]) {
    const l = new THREE.Mesh(new THREE.CylinderGeometry(0.05 * scale, 0.055 * scale, 0.5 * scale, 10), logMat);
    l.rotation.z = Math.PI / 2; l.rotation.y = a; l.position.set(0, 0.05 * scale + (a > 1 ? 0.07 : 0), dz); l.castShadow = true;
    g.add(l);
  }
  const ember = std({ color: 0x220800, emissive: 0xff5a10, emissiveIntensity: 1.8 });
  const bed = new THREE.Mesh(new THREE.CircleGeometry(0.28 * scale, 20), ember); bed.rotation.x = -Math.PI / 2; bed.position.y = 0.005; g.add(bed);
  const flames = [];
  const spr = T.glowSprite();
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: spr, color: new THREE.Color().setHSL(0.06 + i * 0.006, 1, 0.55), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
    m.userData = { laser: false, ph: i * 1.7, x: (i % 3 - 1) * 0.1 * scale };
    g.add(m); flames.push(m);
  }
  const light = new THREE.PointLight(0xff8a3a, 3.2 * scale, 6, 1.8);
  light.position.set(0, 0.3 * scale, 0.05);
  light.castShadow = R.q.fireShadow; light.shadow.mapSize.set(512, 512); light.shadow.bias = -0.004;
  g.add(light);
  R.updaters.push((dt, t) => {
    const f = 0.75 + 0.25 * Math.sin(t * 13.1) * Math.sin(t * 7.3 + 1) + 0.1 * Math.sin(t * 29);
    light.intensity = 3.2 * scale * f;
    flames.forEach((m, i) => {
      const p = m.userData, k = 0.5 + 0.5 * Math.sin(t * (6 + i) + p.ph);
      m.position.set(p.x + 0.03 * Math.sin(t * 9 + i), (0.12 + 0.12 * k + (i % 3) * 0.05) * scale, 0);
      m.scale.set((0.22 + 0.1 * k) * scale, (0.42 + 0.3 * k) * scale, 1);
      m.material.opacity = 0.55 + 0.35 * k;
    });
  });
  R.fire = g;
  return g;
}

export function dogBed(R, x, z, color = 0x7b3b2a) {
  const fab = T.fabric({ tint: color, key: 'bed' + color });
  const mat = std({ map: fab.map, normalMap: fab.normalMap, roughness: 0.95 });
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.11, 14, 36), mat);
  rim.rotation.x = -Math.PI / 2; rim.position.set(x, 0.1, z); rim.scale.z = 0.8; rim.castShadow = rim.receiveShadow = true;
  const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.44, 0.08, 32), std({ map: T.fabric({ tint: 0xd8cdb8, key: 'pad' }).map, roughness: 1 }));
  pad.position.set(x, 0.04, z); pad.receiveShadow = true;
  R.group.add(rim, pad);
  R.bed = { x, z, r: 0.5 };
  R.area('rug', x - 0.5, z - 0.5, x + 0.5, z + 0.5);
}

export function rugMesh(R, x, z, w, d, t) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, 0.014, d, 2, 0.006), texMat(t, { roughness: 1 }));
  m.position.set(x, 0.007, z); m.receiveShadow = true; m.userData.laser = true; m.userData.floor = true;
  R.group.add(m);
  // fringe at the short ends
  const n = Math.floor(d / 0.025), fr = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.004, 0.006), std({ color: 0xece4d2, roughness: 1 }), n * 2);
  const o = new THREE.Object3D(); let k = 0;
  for (const s of [-1, 1]) for (let i = 0; i < n; i++) { o.position.set(x + s * (w / 2 + 0.033), 0.003, z - d / 2 + (i + 0.5) * (d / n)); o.rotation.y = (Math.random() - 0.5) * 0.3; o.updateMatrix(); fr.setMatrixAt(k++, o.matrix); }
  fr.userData.laser = false; R.group.add(fr);
  R.area('rug', x - w / 2, z - d / 2, x + w / 2, z + d / 2);
  return m;
}

export function sofa(R, x0, x1, zBack, color) {
  const fab = T.fabric({ tint: color, key: 'sofa' + color });
  const mat = std({ map: fab.map, normalMap: fab.normalMap, roughness: 0.92 });
  const w = x1 - x0, cx = (x0 + x1) / 2, d = 0.92, zc = zBack + d / 2;
  R.box(w, 0.28, d, mat, cx, 0.24, zc, { round: 0.06 });                     // base
  R.box(w, 0.62, 0.24, mat, cx, 0.62, zBack + 0.12, { round: 0.08 });        // back
  for (const s of [-1, 1]) R.box(0.2, 0.32, d, mat, cx + s * (w / 2 - 0.1), 0.54, zc, { round: 0.08 }); // arms
  const n = 3, cw = (w - 0.4) / n;
  for (let i = 0; i < n; i++) {
    R.box(cw - 0.02, 0.14, d - 0.3, mat, x0 + 0.2 + cw * (i + 0.5), 0.45, zc + 0.08, { round: 0.06 });         // seat cushions
    R.box(cw - 0.06, 0.42, 0.16, mat, x0 + 0.2 + cw * (i + 0.5), 0.72, zBack + 0.3, { round: 0.07 }).rotation.x = -0.15; // back cushions
  }
  const legMat = std({ color: 0x2a1a10, roughness: 0.5 });
  for (const sx of [x0 + 0.08, x1 - 0.08]) for (const sz of [zBack + 0.08, zBack + d - 0.08]) R.box(0.05, 0.1, 0.05, legMat, sx, 0.05, sz);
  // a throw cushion in Spot's red
  R.box(0.38, 0.36, 0.12, std({ color: 0xa8242d, roughness: 0.9 }), x0 + 0.38, 0.66, zBack + 0.42, { round: 0.06 }).rotation.set(-0.3, 0.3, 0.1);
  R.solid(x0, zBack, x1, zBack + d, 0.9);
}

export function lamp(R, x, z, h = 1.55) {
  const metal = std({ color: 0x1d1d1f, metalness: 0.8, roughness: 0.35 });
  R.box(0.28, 0.03, 0.28, metal, x, 0.015, z, { round: 0.01 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, h, 8), metal); pole.position.set(x, h / 2, z); pole.castShadow = true; R.group.add(pole);
  const shadeMat = std({ color: 0xf2e6cf, emissive: 0xffc985, emissiveIntensity: 0, side: THREE.DoubleSide, roughness: 1 });
  const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.22, 0.26, 24, 1, true), shadeMat); shade.position.set(x, h, z); R.group.add(shade);
  const light = new THREE.PointLight(0xffc98a, 0, 7, 1.7); light.position.set(x, h - 0.05, z); light.castShadow = R.q.lampShadow; light.shadow.mapSize.set(512, 512); light.shadow.bias = -0.003;
  R.group.add(light);
  R.timeHooks.push(time => { const on = time !== 'day'; light.intensity = on ? (time === 'night' ? 9 : 8) : 0; shadeMat.emissiveIntensity = on ? 1.4 : 0; });
  R.solid(x - 0.15, z - 0.15, x + 0.15, z + 0.15, 0.2);
}

export function bookshelf(R, x, z0, z1) {
  const wood = texMat(rep(T.planks({ key: 'shelf', light: 0x6e4a2e, dark: 0x3a2516, rows: 4 }), 0.5, 0.5), { roughness: 0.6 });
  const h = 1.9, d = 0.34, len = z1 - z0, zc = (z0 + z1) / 2, xc = x - d / 2;
  R.box(d, h, 0.03, wood, xc, h / 2, z0); R.box(d, h, 0.03, wood, xc, h / 2, z1);
  R.box(0.02, h, len, wood, x - 0.01, h / 2, zc);
  const shelves = 5;
  for (let i = 0; i <= shelves; i++) R.box(d, 0.03, len, wood, xc, 0.04 + i * (h - 0.08) / shelves, zc);
  // books
  const r = rng(77), colors = [0x7a2c2c, 0x2c4a6e, 0xc9b98f, 0x335c45, 0x1e1e24, 0xb36b2a, 0x6e5a8a, 0xe8e0cf];
  const count = 160, books = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), std({ roughness: 0.75 }), count);
  const o = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
  for (let s = 0; s < shelves && k < count; s++) {
    let zz = z0 + 0.04;
    while (zz < z1 - 0.08 && k < count) {
      const bw = 0.025 + r() * 0.035, bh = 0.2 + r() * 0.12, bd = 0.2 + r() * 0.08;
      if (r() < 0.08) { zz += 0.08; continue; }
      o.position.set(xc + 0.02, 0.055 + s * (h - 0.08) / shelves + bh / 2, zz + bw / 2); o.scale.set(bd, bh, bw);
      o.rotation.set(r() < 0.06 ? 0.15 : 0, 0, 0); o.updateMatrix();
      books.setMatrixAt(k, o.matrix); books.setColorAt(k, c.setHex(colors[Math.floor(r() * colors.length)])); k++; zz += bw + 0.002;
    }
  }
  books.count = k; books.castShadow = true; books.receiveShadow = true; R.group.add(books);
  R.solid(x - d, z0, x, z1, h);
}

export function plant(R, x, z, s = 1) {
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2 * s, 0.15 * s, 0.38 * s, 20), std({ color: 0xb4643c, roughness: 0.8 }));
  pot.position.set(x, 0.19 * s, z); pot.castShadow = pot.receiveShadow = true; R.group.add(pot);
  const leafGeo = new THREE.SphereGeometry(1, 8, 6); leafGeo.scale(0.06, 0.012, 0.22); leafGeo.translate(0, 0, 0.2);
  const leafMat = std({ color: 0x2f6b34, roughness: 0.6, side: THREE.DoubleSide });
  const r = rng(Math.floor(x * 100 + z * 7) + 99), n = 26, leaves = new THREE.InstancedMesh(leafGeo, leafMat, n), o = new THREE.Object3D();
  for (let i = 0; i < n; i++) {
    o.position.set(x, (0.38 + 0.25 * r()) * s, z); o.rotation.set(-0.5 - r() * 0.8, r() * TAU, 0); o.scale.setScalar(s * (0.8 + r() * 0.6)); o.updateMatrix();
    leaves.setMatrixAt(i, o.matrix);
  }
  leaves.castShadow = true; R.group.add(leaves);
  R.solid(x - 0.22 * s, z - 0.22 * s, x + 0.22 * s, z + 0.22 * s, 0.9);
}

export function sun(R, q) {
  const s = new THREE.DirectionalLight(0xfff1dc, 3);
  s.castShadow = true;
  s.shadow.mapSize.set(q.shadowSize, q.shadowSize);
  const ext = Math.max(R.hw, R.hd) + 1.5;
  Object.assign(s.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 0.5, far: 40 });
  s.shadow.bias = -0.0004; s.shadow.normalBias = 0.02; s.shadow.radius = q.shadowRadius;
  R.group.add(s, s.target);
  return s;
}

// Instanced grass blades that sway in the wind (vertex shader); none on the Low preset.
export function grassBlades(R, count, x0, z0, x1, z1) {
  if (!count) return;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-0.012, 0, 0, 0.012, 0, 0, 0, 0.16, 0], 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
  const mat = std({ color: 0x5a8a3a, roughness: 0.8, side: THREE.DoubleSide });
  const shader = { t: { value: 0 } };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shader.t;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      vec4 ip = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float sway = sin(uTime * 1.7 + ip.x * 0.9 + ip.z * 0.6) * 0.5 + sin(uTime * 3.1 + ip.x * 2.3) * 0.25;
      transformed.x += sway * 0.05 * position.y / 0.16;
      transformed.z += sway * 0.03 * position.y / 0.16;`);
  };
  const m = new THREE.InstancedMesh(geo, mat, count), o = new THREE.Object3D(), c = new THREE.Color(), r = rng(5);
  let k = 0;
  while (k < count) {
    const x = x0 + r() * (x1 - x0), z = z0 + r() * (z1 - z0);
    o.position.set(x, 0, z); o.rotation.set((r() - 0.5) * 0.4, r() * TAU, 0); o.scale.set(1, 0.6 + r() * 0.9, 1); o.updateMatrix();
    m.setMatrixAt(k, o.matrix); m.setColorAt(k, c.setHSL(0.24 + r() * 0.06, 0.45 + r() * 0.2, 0.25 + r() * 0.15)); k++;
  }
  m.receiveShadow = true; m.userData.laser = false;
  R.group.add(m);
  R.updaters.push((dt, t) => { shader.t.value = t; });
}

export function tree(R, x, z) {
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.6, 14), texMat(T.bark()));
  trunk.position.set(x, 1.3, z); trunk.castShadow = trunk.receiveShadow = true; trunk.userData.laser = true; R.group.add(trunk);
  const leafMat = std({ color: 0x3f6e2e, roughness: 1, vertexColors: true, side: THREE.DoubleSide });
  const r = rng(321);
  const crown = new THREE.Group(); crown.position.set(x, 2.9, z); R.group.add(crown);
  for (let i = 0; i < 9; i++) {
    const g = new THREE.IcosahedronGeometry(0.7 + r() * 0.4, 4);
    const p = g.attributes.position, col = [];
    for (let j = 0; j < p.count; j++) {
      const x = p.getX(j), y = p.getY(j), z = p.getZ(j), k = 1 + 0.12 * Math.sin(x * 9 + i) * Math.sin(y * 11) * Math.sin(z * 7) + 0.06 * (r() - 0.5);
      p.setXYZ(j, x * k, y * k, z * k);
      const shade = 0.75 + 0.35 * (y > 0 ? y : 0) + 0.15 * (r() - 0.5);
      col.push(0.85 * shade, 1.0 * shade, 0.7 * shade);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, leafMat); m.position.set((r() - 0.5) * 1.6, (r() - 0.3) * 1.1, (r() - 0.5) * 1.6);
    m.castShadow = true; m.receiveShadow = true; crown.add(m);
  }
  // leaf cards scattered over the crown, so its outline is leafy rather than faceted
  const blobs = crown.children.slice();
  blobs.forEach(b => b.scale.setScalar(0.88));
  const n = R.q.grass ? 2600 : 900;
  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.16), std({ map: T.leafCard(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.8 }), n);
  const o = new THREE.Object3D(), c = new THREE.Color(), dir = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const b = blobs[i % blobs.length], rad = b.geometry.parameters.radius * 0.95;
    dir.set(r() * 2 - 1, r() * 1.6 - 0.5, r() * 2 - 1).normalize();
    o.position.copy(b.position).addScaledVector(dir, rad * (0.9 + r() * 0.25));
    o.rotation.set(r() * 6.28, r() * 6.28, r() * 6.28); o.scale.setScalar(0.7 + r() * 0.7); o.updateMatrix();
    leaves.setMatrixAt(i, o.matrix); leaves.setColorAt(i, c.setHSL(0.25 + r() * 0.06, 0.45, 0.28 + r() * 0.16));
  }
  leaves.castShadow = true; leaves.receiveShadow = true; leaves.userData.laser = false; crown.add(leaves);
  R.updaters.push((dt, t) => { crown.rotation.z = 0.015 * Math.sin(t * 0.9); crown.rotation.x = 0.01 * Math.sin(t * 0.7 + 1); });
  R.solid(x - 0.26, z - 0.26, x + 0.26, z + 0.26, 2.5);
}

export function flowers(R, x, z, w, d) {
  const r = rng(44), n = 140, geo = new THREE.SphereGeometry(0.035, 8, 6), m = new THREE.InstancedMesh(geo, std({ roughness: 0.6 }), n);
  const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.004, 0.004, 1, 4), std({ color: 0x2f5a24 }), n);
  const o = new THREE.Object3D(), c = new THREE.Color(), cols = [0xe23b4b, 0xf2c14e, 0xf7f3e8, 0x8a5ad8, 0xff8a3d];
  for (let i = 0; i < n; i++) {
    const px = x + (r() - 0.5) * w, pz = z + (r() - 0.5) * d, h = 0.25 + r() * 0.3;
    o.position.set(px, 0.18 + h, pz); o.scale.setScalar(0.8 + r() * 0.6); o.rotation.set(0, 0, 0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.setHex(cols[Math.floor(r() * cols.length)]));
    o.position.set(px, 0.18 + h / 2, pz); o.scale.set(1, h, 1); o.updateMatrix(); stem.setMatrixAt(i, o.matrix);
  }
  m.castShadow = true; R.group.add(m, stem);
}

export function christmasTree(R, x, z) {
  const needles = std({ color: 0x1f4a2c, roughness: 0.9, flatShading: true });
  const tree = new THREE.Group(); tree.position.set(x, 0, z); R.group.add(tree);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.3, 18), std({ color: 0x8a2a2a, roughness: 0.6 })); pot.position.y = 0.15; tree.add(pot);
  const r = rng(12);
  for (let i = 0; i < 5; i++) {
    const rad = 0.75 - i * 0.13, h = 0.7 - i * 0.06, y = 0.45 + i * 0.36;
    const g = new THREE.ConeGeometry(rad, h, 20, 3, true);
    const p = g.attributes.position;
    for (let j = 0; j < p.count; j++) { const k = 1 + 0.14 * (r() - 0.5); p.setX(j, p.getX(j) * k); p.setZ(j, p.getZ(j) * k); }
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, needles); m.position.y = y + h / 2; m.castShadow = true; m.receiveShadow = true; m.userData.laser = true; tree.add(m);
  }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), std({ color: 0xffe28a, emissive: 0xffd060, emissiveIntensity: 3 })); star.position.y = 2.45; tree.add(star);
  // fairy lights in a spiral, twinkling
  const n = 120, bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.018, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), n);
  const o = new THREE.Object3D(), base = [], c = new THREE.Color(), cols = [0xffc870, 0xff5050, 0x60a0ff, 0x70ff90, 0xffe0a0];
  for (let i = 0; i < n; i++) {
    const t = i / n, y = 0.5 + t * 1.85, rad = (0.72 - t * 0.62) + 0.02, a = t * TAU * 7;
    o.position.set(Math.cos(a) * rad, y, Math.sin(a) * rad); o.updateMatrix(); bulbs.setMatrixAt(i, o.matrix);
    base.push(new THREE.Color(cols[i % cols.length]).multiplyScalar(3));
  }
  bulbs.userData.laser = false; tree.add(bulbs);
  const glow = new THREE.PointLight(0xffb070, 1.2, 3, 2); glow.position.set(0, 1.2, 0.4); tree.add(glow);
  R.updaters.push((dt, t) => {
    for (let i = 0; i < n; i++) bulbs.setColorAt(i, c.copy(base[i]).multiplyScalar(0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * (1.3 + (i % 7) * 0.4) + i))));
    bulbs.instanceColor.needsUpdate = true;
  });
  // presents
  const wrap = [[0xb3202a, 0xf2d06b], [0x2a5a8a, 0xffffff], [0x2f6a3a, 0xd23a3a], [0xf2efe6, 0xb3202a]];
  [[-0.55, 0.35, 0.34], [0.1, 0.62, 0.28], [0.55, 0.3, 0.3], [-0.2, 0.75, 0.22]].forEach(([dx, dz, s], i) => {
    const [a, b] = wrap[i];
    const bx = R.box(s, s * 0.8, s, std({ color: a, roughness: 0.55 }), x + dx, s * 0.4, z + dz, { round: 0.01 });
    R.box(s * 1.02, s * 0.82, 0.04, std({ color: b, roughness: 0.4 }), x + dx, s * 0.4, z + dz);
    R.box(0.04, s * 0.82, s * 1.02, std({ color: b, roughness: 0.4 }), x + dx, s * 0.4, z + dz);
    bx.rotation.y = i * 0.4;
  });
  R.solid(x - 0.8, z - 0.8, x + 0.8, z + 1.0, 2.4);
}

