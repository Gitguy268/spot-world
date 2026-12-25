// The house as plain data: rooms, walls, and the spot in each room that opens a game.
// No three.js here, so Node can test it. Metres; x across, z towards the camera.
export const HW = 7.5, HD = 4;

export const ROOMS = [
  { id: 'kitchen', name: 'Kitchen', x0: -7.5, z0: -4, x1: -2.5, z1: 0 },
  { id: 'living', name: 'Living room', x0: -2.5, z0: -4, x1: 2.5, z1: 0 },
  { id: 'garden', name: 'Garden', x0: 2.5, z0: -4, x1: 7.5, z1: 0 },
  { id: 'arcade', name: 'Arcade', x0: -7.5, z0: 0, x1: -2.5, z1: 4 },
  { id: 'playroom', name: 'Playroom', x0: -2.5, z0: 0, x1: 2.5, z1: 4 },
  { id: 'study', name: 'Study', x0: 2.5, z0: 0, x1: 7.5, z1: 4 },
];

// path is the game's folder next to this site on gitguy268.github.io
export const GAMES = [
  { id: 'snake', path: 'spot-snake', room: 'kitchen', x: -5, z: -2.1, name: 'Biscuit Snake', text: 'Eat biscuits, grow longer, mind the flower beds.' },
  { id: 'hd', path: 'spot-light-hd', room: 'playroom', x: 0, z: 2.3, name: 'Spot-light HD', text: 'Chase the laser dot in seven modes.' },
  { id: 'fetch', path: 'spot-fetch', room: 'garden', x: 4.9, z: -1.8, name: 'Spot Fetch', text: 'Throw the ball across a 3D park. In Dutch.' },
  { id: 'classic', path: 'spot-light', room: 'arcade', x: -6.5, z: 1.6, name: 'Spot-light', text: 'The first laser game, in 2D, 3D and 8-bit.' },
  { id: 'apporteren', path: 'spot-apporteren', room: 'arcade', x: -5, z: 1.6, name: 'Spot apporteert', text: 'The original fetch game, side view. In Dutch.' },
  { id: 'says', path: 'spot-says', room: 'study', x: 5, z: 1.8, name: 'Spot Says', text: 'Turns a bark or a photo into a sentence. Downloads its models first.' },
  { id: 'screensaver', path: 'spot-screensaver', room: 'living', x: -1.5, z: -1.9, name: 'Spot Screensaver', text: 'Watch Spot nap by the fire and dream.' },
  { id: 'cozy', path: 'cozy-christmas-lab', room: 'living', x: 0.3, z: -2.6, name: 'Cozy Christmas Lab', text: 'An 8-bit Christmas room on the old TV.' },
  { id: 'moodboard', path: 'spot-moodboard', room: 'living', x: 1.8, z: -2.9, name: 'Moodboard', text: 'Pictures of Spot on the pinboard.' },
];

export const START = { x: 0.3, z: -0.9 };

// Inner walls, each with doorways given as [centre, width]
const T = 0.06;
const split = (from, to, doors) => {
  const parts = []; let a = from;
  for (const [c, w] of doors) { parts.push([a, c - w / 2]); a = c + w / 2; }
  parts.push([a, to]);
  return parts;
};
const alongX = (z, from, to, doors) => split(from, to, doors).map(([a, b]) => ({ x0: a, z0: z - T, x1: b, z1: z + T }));
const alongZ = (x, from, to, doors) => split(from, to, doors).map(([a, b]) => ({ x0: x - T, z0: a, x1: x + T, z1: b }));
export const WALLS = [
  ...alongX(0, -HW, HW, [[-3.5, 1.4], [0, 1.4], [3.6, 1.4]]),
  ...alongZ(-2.5, -HD, HD, [[-1.4, 1.4], [2.4, 1.4]]),
  ...alongZ(2.5, -HD, HD, [[-1.4, 1.4], [2.4, 1.4]]),
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Keeps a walker of radius r inside the house and out of the boxes; hitting one kills the speed into it.
export function collide(s, r, boxes) {
  s.x = clamp(s.x, -HW + r, HW - r); s.z = clamp(s.z, -HD + r, HD - r);
  for (const o of boxes) {
    const cx = clamp(s.x, o.x0, o.x1), cz = clamp(s.z, o.z0, o.z1), dx = s.x - cx, dz = s.z - cz, d = Math.hypot(dx, dz);
    if (d >= r) continue;
    if (d > 1e-6) {
      const nx = dx / d, nz = dz / d, vn = s.vx * nx + s.vz * nz;
      s.x = cx + nx * r; s.z = cz + nz * r;
      if (vn < 0) { s.vx -= vn * nx; s.vz -= vn * nz; }
    } else { // inside: leave by the nearest side
      const [ox, oz] = [[o.x0 - r - s.x, 0], [o.x1 + r - s.x, 0], [0, o.z0 - r - s.z], [0, o.z1 + r - s.z]].sort((a, b) => Math.hypot(...a) - Math.hypot(...b))[0];
      s.x += ox; s.z += oz;
    }
  }
}

export const SPOT_R = 0.3, RING_R = 0.55;
export const gameAt = (x, z) => GAMES.find((g) => Math.hypot(g.x - x, g.z - z) < RING_R) || null;

// Ids of the games Spot cannot walk to from the start (tests only): flood fill in 10 cm steps.
export function unreachable(boxes) {
  const N = 0.1, seen = new Set(), left = new Set(GAMES.map((g) => g.id)), todo = [START];
  while (todo.length && left.size) {
    const p = todo.pop();
    for (const [dx, dz] of [[N, 0], [-N, 0], [0, N], [0, -N]]) {
      const q = { x: Math.round((p.x + dx) * 10) / 10, z: Math.round((p.z + dz) * 10) / 10, vx: 0, vz: 0 }, key = `${q.x},${q.z}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const t = { ...q };
      collide(t, SPOT_R, boxes);
      if (Math.hypot(t.x - q.x, t.z - q.z) > 1e-6) continue;
      const g = gameAt(q.x, q.z);
      if (g) left.delete(g.id);
      todo.push(q);
    }
  }
  return [...left];
}
