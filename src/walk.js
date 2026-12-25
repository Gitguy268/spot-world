// Spot walks where you steer him. Plain maths, no three.js. The fields match what dog.js draws.
import { collide, SPOT_R } from './layout.js';

const VMAX = 2.9;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const newWalker = (x, z) => ({ x, z, vx: 0, vz: 0, heading: 0.4, speed: 0, idle: 0, pose: 'stand', look: null, headDown: 0, sniff: false, pant: 0, wag: 0.6, alert: 0, get pos() { return this; } });

// want is the direction to walk in, length 0 to 1
export function step(s, want, boxes, dt) {
  const len = Math.hypot(want.x, want.z), k = 1 - Math.exp(-7 * dt), x = s.x, z = s.z;
  s.vx += (want.x * VMAX - s.vx) * k; s.vz += (want.z * VMAX - s.vz) * k;
  s.x += s.vx * dt; s.z += s.vz * dt;
  collide(s, SPOT_R, boxes);
  s.speed = dt > 0 ? Math.min(VMAX, Math.hypot(s.x - x, s.z - z) / dt) : 0; // what he really covered: no running on the spot against a wall
  if (len > 0.05) {
    const d = Math.atan2(want.x, want.z) - s.heading;
    s.heading += clamp(Math.atan2(Math.sin(d), Math.cos(d)), -9 * dt, 9 * dt);
    s.idle = 0;
  } else s.idle += dt;
  s.pose = s.idle > 40 ? 'sleep' : s.idle > 8 ? 'sit' : 'stand';
  s.pant += ((s.speed > 2 ? 0.6 : 0) - s.pant) * Math.min(1, dt * 0.5);
}
