// The page: renderer, camera, steering Spot, the dialogs, and opening games in a frame.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createDog, SPOT } from './dog.js';
import { buildHouse } from './house.js';
import { newWalker, step } from './walk.js';
import { ROOMS, GAMES, START, SPOT_R, collide, gameAt, unreachable } from './layout.js';
import { TROPHIES, THINGS, PAY, readGames, load, store, collect, biscuits, buy, collarColour } from './progress.js';

const $ = (s) => document.querySelector(s);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

// Saves are shared only when the games are served from this page's own origin.
const shared = import.meta.env.MODE === 'development' || location.hostname === 'gitguy268.github.io';
const GAMES_URL = shared ? new URL('../', location.href).href : 'https://gitguy268.github.io/';
$('#notice').hidden = shared;

const storage = (() => { try { return localStorage; } catch { return undefined; } })(); // reading the property itself can throw
const save = load(storage);
const spot = newWalker(START.x, START.z);
let house = null, playing = null, near = null; // near: the game whose ring Spot stands in

// ---------------------------------------------------------------- trophies and shop
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 4500); }

function checkTrophies() {
  const fresh = collect(save, readGames(storage));
  if (fresh.length) {
    toast(`${fresh.length === 1 ? `Trophy won: “${fresh[0].name}”` : `${fresh.length} new trophies:`} ${fresh.length * PAY} biscuits for Spot.`);
    house?.rebuild();
  }
  store(save, storage);
  sync();
}
function sync() {
  const have = Math.max(0, biscuits(save)), won = (id) => TROPHIES.filter((t) => t.game === id);
  const count = (id) => `${won(id).filter((t) => save.earned.includes(t.id)).length} of ${won(id).length}`;
  $('#nBiscuits').textContent = $('#shopBiscuits').textContent = have;
  $('#nTrophies').textContent = save.earned.length;
  $('#roomList').replaceChildren(...GAMES.map((g) => el('li', {},
    el('span', {}, el('b', { textContent: g.name }), el('small', { textContent: `${ROOMS.find((r) => r.id === g.room).name}. ${g.text}${won(g.id).length ? ` ${count(g.id)} trophies.` : ''}` })),
    el('button', { className: 'btn', textContent: 'Play', ariaLabel: `Play ${g.name}`, onclick: () => open(g) }))));
  $('#trophyList').replaceChildren(...[...GAMES, { id: 'world', name: 'The house' }].filter((g) => won(g.id).length).flatMap((g) => [
    el('h3', {}, g.name, el('small', { textContent: count(g.id) })),
    el('ul', { className: 'cups' }, ...won(g.id).map((t) => {
      const got = save.earned.includes(t.id);
      return el('li', { className: got ? 'got' : '' }, el('b', { textContent: t.name }), `${t.text}${got ? ' Won.' : ''}`);
    }))]));
  $('#shopList').replaceChildren(...[{ id: null, name: 'Red collar', collar: SPOT.collar }, ...THINGS].map((t) => {
    const owned = !t.id || save.owned.includes(t.id), worn = t.collar && save.collar === t.id;
    const name = el('b', {}, t.name);
    if (t.collar) { const s = el('span', { className: 'swatch' }); s.style.background = `#${t.collar.toString(16).padStart(6, '0')}`; name.prepend(s); }
    const b = el('button', { className: 'btn', textContent: worn ? 'Wearing it' : owned ? (t.collar ? 'Wear' : 'In the house') : `${t.price} biscuits`, disabled: worn || (owned ? !t.collar : have < t.price) });
    b.setAttribute('aria-label', `${t.name}: ${b.textContent}`);
    b.onclick = () => {
      if (owned) save.collar = t.id; else if (!buy(save, t.id)) return;
      store(save, storage); house?.rebuild(); sync();
      $('#shop .btn').focus(); // the clicked button was replaced
    };
    return el('li', {}, el('span', {}, name, el('small', { textContent: t.text || 'For around his neck.' })), b);
  }));
}

// ---------------------------------------------------------------- opening a game
function open(g) {
  if (playing) return;
  document.querySelectorAll('dialog[open]').forEach((d) => d.close());
  if (!save.visited.includes(g.id)) save.visited.push(g.id);
  store(save, storage);
  const frame = el('iframe', { title: g.name, src: `${GAMES_URL}${g.path}/`, allow: 'fullscreen; autoplay; gamepad; microphone' });
  frame.addEventListener('load', () => frame.contentWindow?.focus());
  playing = { g, frame };
  $('#stage').append(frame);
  $('#gameName').textContent = g.name;
  $('#play').hidden = false;
  document.title = `${g.name} | Spot's World`;
  keys.clear(); hold = null;
}
function goHome() {
  if (!playing || playing.leaving) return;
  const { g, frame } = playing;
  playing.leaving = true;
  const done = () => {
    if (!frame.isConnected) return;
    frame.remove(); playing = null;
    $('#play').hidden = true; document.title = "Spot's World";
    spot.x = g.x; spot.z = g.z; spot.idle = 0;
    checkTrophies();
    if (house) $('#c').focus(); else $('#rooms').showModal();
  };
  // Leave the game's page first: some games save on pagehide. replace() keeps browser history clean.
  frame.addEventListener('load', done, { once: true });
  setTimeout(done, 1500);
  frame.contentWindow.location.replace('about:blank');
}
$('#home').addEventListener('click', goHome);
$('#enter').addEventListener('click', () => near && open(near));
document.querySelectorAll('[data-open]').forEach((b) => b.addEventListener('click', () => { keys.clear(); hold = null; $(`#${b.dataset.open}`).showModal(); }));

// ---------------------------------------------------------------- steering
const keys = new Set();
let hold = null; // where the mouse button or finger is held, in pixels
const DIR = { w: [0, -1], arrowup: [0, -1], s: [0, 1], arrowdown: [0, 1], a: [-1, 0], arrowleft: [-1, 0], d: [1, 0], arrowright: [1, 0] };
addEventListener('keydown', (e) => {
  if (playing || document.querySelector('dialog[open]') || e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.toLowerCase();
  if (DIR[k]) { keys.add(k); e.preventDefault(); }
  if (k === 'enter' && near && !e.repeat && !e.target.closest('button, a')) { e.preventDefault(); open(near); }
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => { keys.clear(); hold = null; });

function startHouse() {
  const canvas = $('#c'), phone = matchMedia('(pointer: coarse)').matches, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const low = new URLSearchParams(location.search).has('low'); // ?low for slow computers
  const q = low ? { dpr: 1, fur: 4, shadowSize: 512, shadowRadius: 1, grass: 0 } : phone ? { dpr: 1.5, fur: 8, shadowSize: 1024, shadowRadius: 3, grass: 2500 } : { dpr: 2, fur: 14, shadowSize: 2048, shadowRadius: 4, grass: 9000 };
  Object.assign(q, { fireShadow: false, lampShadow: false });
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !low, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q.dpr));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = !low; renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);
  scene.background = new THREE.Color(0x1f2a2b); scene.fog = new THREE.Fog(0x1f2a2b, 16, 34);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.3;

  let R, dog;
  const ball = { x: 0.9, z: 1.7, vx: 0, vz: 0, mesh: new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), new THREE.MeshStandardMaterial({ color: 0xcde04a, roughness: 0.9 })) };
  ball.mesh.castShadow = true; scene.add(ball.mesh);
  function rebuild() {
    if (R) { scene.remove(R.group); R.dispose(); }
    R = buildHouse(q, save); scene.add(R.group);
    if (!dog || dog.colour !== collarColour(save)) {
      if (dog) scene.remove(dog.group);
      dog = createDog({ ...SPOT, collar: collarColour(save) }, q.fur); dog.colour = collarColour(save); scene.add(dog.group);
    }
    ball.mesh.visible = save.owned.includes('ball');
    collide(spot, SPOT_R, R.colliders); // something new may stand where he stood
  }
  rebuild();

  const size = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', size); size();

  const ray = new THREE.Raycaster(), floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3(), ndc = new THREE.Vector2();
  canvas.addEventListener('pointerdown', (e) => { if (e.button) return; canvas.setPointerCapture(e.pointerId); hold = { x: e.clientX, y: e.clientY }; });
  canvas.addEventListener('pointermove', (e) => { if (hold) hold = { x: e.clientX, y: e.clientY }; });
  for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, () => { hold = null; });

  function want() {
    let x = 0, z = 0;
    for (const k of keys) { x += DIR[k][0]; z += DIR[k][1]; }
    if (!x && !z && hold) {
      // shortcut: he walks straight at the pointer and stops at walls, add path finding if people get stuck
      ray.setFromCamera(ndc.set((hold.x / innerWidth) * 2 - 1, 1 - (hold.y / innerHeight) * 2), camera);
      if (!ray.ray.intersectPlane(floor, hit)) return { x, z };
      x = hit.x - spot.x; z = hit.z - spot.z;
      const d = Math.hypot(x, z);
      return d < 0.15 ? { x: 0, z: 0 } : { x: x / Math.max(d, 0.7), z: z / Math.max(d, 0.7) };
    }
    const l = Math.hypot(x, z) || 1;
    return { x: x / l, z: z / l };
  }

  function rollBall(dt) {
    const dx = ball.x - spot.x, dz = ball.z - spot.z, d = Math.hypot(dx, dz);
    if (d < 0.42 && spot.speed > 0.4) { ball.vx = (dx / (d || 1)) * spot.speed * 1.5; ball.vz = (dz / (d || 1)) * spot.speed * 1.5; }
    ball.vx *= Math.exp(-1.1 * dt); ball.vz *= Math.exp(-1.1 * dt);
    ball.x += ball.vx * dt; ball.z += ball.vz * dt;
    collide(ball, 0.06, R.colliders);
    ball.mesh.position.set(ball.x, 0.06, ball.z);
  }

  const at = new THREE.Vector3(spot.x, 0.3, spot.z);
  const place = () => {
    // a narrow screen needs more distance to show a whole room
    const far = 8.4 * Math.max(1, Math.min(1.7, 1.05 / camera.aspect));
    camera.position.set(at.x, far * 0.78, at.z + far * 0.7); camera.lookAt(at);
  };
  let last = performance.now(), time = 0;
  function tick(dt) {
    time += dt;
    const w = want();
    if (w.x || w.z) $('#hint').hidden = true;
    step(spot, w, R.colliders, dt);
    if (ball.mesh.visible) rollBall(dt);
    dog.update(dt, spot);
    R.update(dt, time);
    const now = gameAt(spot.x, spot.z);
    if (now !== near) { near = now; $('#enter').hidden = !near; if (near) { $('#enter').textContent = `Play ${near.name}`; $('#hint').hidden = true; } }
    for (const r of R.rings) { const on = near?.id === r.id; r.ring.scale.setScalar(on ? 1.15 : calm ? 1 : 1 + 0.05 * Math.sin(time * 2.5)); r.ring.material.opacity = on ? 1 : 0.8; }
    const k = 1 - Math.exp(-4 * dt);
    at.x += (clamp(spot.x, -5.2, 5.2) - at.x) * k; at.z += (clamp(spot.z - 0.5, -2.9, 2) - at.z) * k;
    place();
    renderer.render(scene, camera);
  }
  renderer.setAnimationLoop((t) => {
    const dt = clamp((t - last) / 1000, 0, 0.05); last = t;
    if (!playing) tick(dt);
  });
  house = { rebuild, unreachable: () => unreachable(R.colliders), info: () => renderer.info.render };
}

checkTrophies();
await Promise.race([document.fonts.load("54px 'Lilita One'").catch(() => {}), new Promise((r) => setTimeout(r, 1500))]); // signs in the house use it
try { startHouse(); } catch (e) {
  console.warn('No 3D house:', e.message);
  $('#c').hidden = $('#hint').hidden = true; $('#nogl').hidden = false;
  if (!playing) $('#rooms').showModal();
}
window.__spotWorld = { spot, save, house, get playing() { return playing?.g.id ?? null; } }; // for tests
