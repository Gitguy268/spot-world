import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TROPHIES, THINGS, PAY, readGames, load, store, collect, biscuits, buy, collarColour } from './progress.js';
import { GAMES } from './layout.js';

const mem = (o = {}) => ({ o, getItem: (k) => o[k] ?? null, setItem: (k, v) => { o[k] = String(v); } });
const won = (s) => { const save = load(s); return collect(save, readGames(s)).map((t) => t.id).sort(); };

test('real saves of all five games become trophies', () => {
  assert.deepEqual(won(mem({
    'spotBest-normal': '27', 'spotBest-puppy': '3',
    'spot-light-hd:v1': JSON.stringify({ achievements: { first_catch: 1, night: 2 }, best: {} }),
    'spot-fetch-v1': JSON.stringify({ stats: {}, mastery: { zit: 0.9, blijf: 0.9, bring: 0.9, aus: 0.9 }, score: 1200, beste: 80, t: 1 }),
    'spot-apporteert-v1': JSON.stringify({ kunde: { zit: 0.5, blijf: 0.2, bring: 0.4, aus: 0.3 }, record: 1000, leven: { totaal: 25, besteReeks: 2 } }),
    'spot-light:v1': JSON.stringify({ dodge: 1, endless: 21.5 }),
  })), ['app:1', 'app:1000', 'app:25', 'classic:dodge', 'classic:endless', 'fetch:1', 'fetch:1000', 'fetch:75', 'fetch:trained', 'hd:first_catch', 'hd:night', 'snake:10', 'snake:25'].sort());
});
test('empty, broken and blocked storage earn nothing and do not throw', () => {
  assert.deepEqual(won(mem()), []);
  for (const bad of ['{', 'null', '7', '[]', '"x"', '{"achievements":3,"leven":null,"mastery":"x","score":"NaN"}'])
    assert.deepEqual(won(mem(Object.fromEntries(['spot-light-hd:v1', 'spot-fetch-v1', 'spot-apporteert-v1', 'spot-light:v1', 'spot-world:v1'].map((k) => [k, bad])))), [], bad);
  const blocked = { getItem() { throw new Error('no'); }, setItem() { throw new Error('no'); } };
  assert.deepEqual(won(blocked), []);
  assert.deepEqual(won(undefined), []);
  store(load(blocked), blocked);
});
test('trophies survive a cleared game save', () => {
  const s = mem({ 'spotBest-normal': '12' }), save = load(s);
  collect(save, readGames(s)); store(save, s);
  delete s.o['spotBest-normal'];
  const again = load(s);
  assert.deepEqual(collect(again, readGames(s)), []);
  assert.equal(biscuits(again), PAY);
});
test('the shop: not without biscuits, not twice, and everything is affordable in the end', () => {
  const save = load(mem());
  assert.equal(buy(save, 'ball'), false);
  save.earned = TROPHIES.map((t) => t.id);
  assert.equal(buy(save, 'nope'), false);
  for (const t of THINGS) assert.equal(buy(save, t.id), true, t.id);
  assert.equal(buy(save, 'ball'), false);
  assert.ok(biscuits(save) >= 0);
  assert.equal(new Set(TROPHIES.map((t) => t.id)).size, TROPHIES.length);
});
test('a tampered save cannot wear a collar it does not own', () => {
  const s = mem({ 'spot-world:v1': JSON.stringify({ earned: ['x', 'snake:10', 'snake:10'], owned: ['ball'], collar: 'collar-gold', visited: 'no' }) });
  const save = load(s);
  assert.deepEqual(save, { earned: ['snake:10'], owned: ['ball'], visited: [], collar: null });
  assert.equal(collarColour(save), 0xc81d1d);
});
test('opening everything earns the house trophy', () => {
  const save = load(mem()); save.visited = GAMES.map((g) => g.id);
  assert.deepEqual(collect(save, readGames(mem())).map((t) => t.id), ['world:all']);
});
