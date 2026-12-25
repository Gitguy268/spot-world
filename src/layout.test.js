import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GAMES, ROOMS, WALLS, unreachable, gameAt } from './layout.js';

test('every game sits in its own room and can be walked to past the walls', () => {
  for (const g of GAMES) {
    const r = ROOMS.find((x) => x.id === g.room);
    assert.ok(g.x > r.x0 && g.x < r.x1 && g.z > r.z0 && g.z < r.z1, g.id);
    assert.equal(gameAt(g.x, g.z).id, g.id);
  }
  assert.deepEqual(unreachable(WALLS), []);
});
test('the reachability check notices a closed door', () => {
  assert.deepEqual(unreachable([...WALLS, { x0: -7.5, z0: 0.5, x1: 7.5, z1: 0.6 }]).sort(), ['apporteren', 'classic', 'hd', 'says']);
});
