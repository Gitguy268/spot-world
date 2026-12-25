import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newWalker, step } from './walk.js';
import { WALLS, HW } from './layout.js';

const run = (s, want, t) => { for (let i = 0; i < t * 60; i++) step(s, want, WALLS, 1 / 60); };
test('Spot walks through a doorway and stops at a wall', () => {
  const s = newWalker(0, -1); run(s, { x: 0, z: 1 }, 1);
  assert.ok(s.z > 0.8, `z ${s.z}`);
  const t = newWalker(1.6, -1); run(t, { x: 0, z: 1 }, 3);
  assert.ok(t.z < -0.3 && t.speed < 0.05, `z ${t.z}, speed ${t.speed}`);
});
test('he stays in the house, and sits and sleeps when left alone', () => {
  const s = newWalker(-5, 3); run(s, { x: -1, z: 0 }, 5);
  assert.ok(s.x >= -HW + 0.3);
  run(s, { x: 0, z: 0 }, 9); assert.equal(s.pose, 'sit');
  run(s, { x: 0, z: 0 }, 35); assert.equal(s.pose, 'sleep');
});
