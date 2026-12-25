// Shared progress. All Spot games live on one origin, so this page can read their saves. It turns
// them into trophies, pays biscuits for those and sells things for the house. It only ever writes
// its own key.
import { GAMES } from './layout.js';

const KEY = 'spot-world:v1';
export const PAY = 10; // biscuits per trophy

const num = (v) => (Number.isFinite(+v) ? Math.max(0, +v) : 0);
const obj = (v) => (v && typeof v === 'object' ? v : {});
const mean = (o, keys) => keys.reduce((a, k) => a + num(obj(o)[k]), 0) / keys.length;
const SKILLS = ['zit', 'blijf', 'bring', 'aus'];
const hd = (id, name, text) => ({ id: `hd:${id}`, game: 'hd', name, text, got: (g) => !!obj(g.hd.achievements)[id] });

// g holds the parsed saves, see readGames
export const TROPHIES = [
  { id: 'snake:10', game: 'snake', name: 'First bag of biscuits', text: 'Score 10.', got: (g) => g.snake.best >= 10 },
  { id: 'snake:25', game: 'snake', name: 'Growing dog', text: 'Score 25.', got: (g) => g.snake.best >= 25 },
  { id: 'snake:50', game: 'snake', name: 'Long lab', text: 'Score 50.', got: (g) => g.snake.best >= 50 },
  { id: 'snake:100', game: 'snake', name: 'Full lawn', text: 'Score 100.', got: (g) => g.snake.best >= 100 },
  { id: 'snake:fast', game: 'snake', name: 'Snake zoomies', text: 'Score 20 at the Zoomies speed.', got: (g) => g.snake.zoomies >= 20 },
  { id: 'snake:all', game: 'snake', name: 'Every pace', text: 'Score 10 at all three speeds.', got: (g) => Math.min(g.snake.puppy, g.snake.normal, g.snake.zoomies) >= 10 },
  hd('first_catch', 'Got it!', 'Spot catches the dot for the first time.'),
  hd('paws', 'Paws of fury', '50 catches in total.'),
  hd('untouchable', 'Untouchable', 'Win Dodge without losing a life.'),
  hd('housequake', 'Housequake', '200 points in one game of Lure.'),
  hd('retriever', 'Good retriever', 'Bring all five balls back in Fetch.'),
  hd('zoomies', 'Zoomies', 'Finish Zoomies in under 35 seconds.'),
  hd('ninja', 'Ninja dot', '30 seconds hidden in Hide & seek.'),
  hd('dreams', 'Sweet dreams', 'Spot falls asleep in his bed.'),
  hd('marathon', 'Marathon lab', 'Spot runs 1 km in total.'),
  hd('wall', 'Wall watcher', 'Spot barks at the wall 25 times.'),
  hd('drift', 'Drift king', 'Spot skids on the floor 20 times.'),
  hd('photo', 'Photographer', 'Save a photo in photo mode.'),
  hd('travelled', 'Well travelled', 'Play in all three places.'),
  hd('night', 'Night owl', 'Play a game at night.'),
  { id: 'fetch:1', game: 'fetch', name: 'Nice throw', text: 'Score your first points.', got: (g) => num(g.fetch.score) >= 1 },
  { id: 'fetch:1000', game: 'fetch', name: 'Park regular', text: '1,000 points in total.', got: (g) => num(g.fetch.score) >= 1000 },
  { id: 'fetch:5000', game: 'fetch', name: 'Arm of steel', text: '5,000 points in total.', got: (g) => num(g.fetch.score) >= 5000 },
  { id: 'fetch:75', game: 'fetch', name: 'Near the flag', text: 'One throw worth 75 points.', got: (g) => num(g.fetch.beste) >= 75 },
  { id: 'fetch:95', game: 'fetch', name: 'On the flag', text: 'One throw worth 95 points.', got: (g) => num(g.fetch.beste) >= 95 },
  { id: 'fetch:trained', game: 'fetch', name: 'Well trained', text: 'All four commands at 80% on average.', got: (g) => mean(g.fetch.mastery, SKILLS) >= 0.8 },
  { id: 'app:1', game: 'apporteren', name: 'He brought it back', text: 'Spot returns one ball.', got: (g) => num(obj(g.apporteren.leven).totaal) >= 1 },
  { id: 'app:25', game: 'apporteren', name: 'Busy retriever', text: 'Spot returns 25 balls.', got: (g) => num(obj(g.apporteren.leven).totaal) >= 25 },
  { id: 'app:100', game: 'apporteren', name: 'Hundred balls', text: 'Spot returns 100 balls.', got: (g) => num(obj(g.apporteren.leven).totaal) >= 100 },
  { id: 'app:streak', game: 'apporteren', name: 'On a roll', text: 'A streak of 5.', got: (g) => num(obj(g.apporteren.leven).besteReeks) >= 5 },
  { id: 'app:1000', game: 'apporteren', name: 'Four digits', text: 'A record of 1,000 points.', got: (g) => num(g.apporteren.record) >= 1000 },
  { id: 'app:champion', game: 'apporteren', name: 'Kampioen', text: 'Reach the highest rank.', got: (g) => mean(g.apporteren.kunde, SKILLS) >= 0.8 },
  { id: 'classic:dodge', game: 'classic', name: 'Kept it away', text: 'Survive 60 seconds of Dodge.', got: (g) => num(g.classic.dodge) >= 1 },
  { id: 'classic:clean', game: 'classic', name: 'Not a scratch', text: 'Survive Dodge with all three lives.', got: (g) => num(g.classic.dodge) >= 3 },
  { id: 'classic:endless', game: 'classic', name: 'Slippery dot', text: 'Dodge for 20 seconds in Endless.', got: (g) => num(g.classic.endless) >= 20 },
  { id: 'classic:lure', game: 'classic', name: 'Tidy up, Spot', text: '200 points in Lure.', got: (g) => num(g.classic.lure) >= 200 },
  { id: 'world:all', game: 'world', name: 'Knows the house', text: 'Open everything in the house once.', got: (g, save) => GAMES.every((x) => save.visited.includes(x.id)) },
];

export const THINGS = [
  { id: 'ball', price: 10, name: 'Tennis ball', text: 'Rolls when Spot bumps into it.' },
  { id: 'collar-blue', price: 20, name: 'Blue collar', collar: 0x1f5fd0 },
  { id: 'collar-green', price: 20, name: 'Green collar', collar: 0x1f8f4a },
  { id: 'rope', price: 20, name: 'Rope toy', text: 'For the playroom.' },
  { id: 'lights', price: 40, name: 'Fairy lights', text: 'Along the back wall.' },
  { id: 'bed', price: 50, name: 'Royal blue bed', text: 'With a gold rim, by the fire.' },
  { id: 'collar-gold', price: 60, name: 'Gold collar', collar: 0xd9a520 },
  { id: 'tree', price: 80, name: 'Christmas tree', text: 'With presents, in the playroom.' },
];
const thing = (id) => THINGS.find((t) => t.id === id);

const read = (storage, key) => { try { return obj(JSON.parse(storage.getItem(key))); } catch { return {}; } };
const raw = (storage, key) => { try { return num(storage.getItem(key)); } catch { return 0; } };

export function readGames(storage) {
  const [puppy, zoomies] = ['puppy', 'zoomies'].map((s) => raw(storage, `spotBest-${s}`));
  const normal = Math.max(raw(storage, 'spotBest-normal'), raw(storage, 'spotBest')); // spotBest: before speeds existed
  return {
    snake: { puppy, normal, zoomies, best: Math.max(puppy, normal, zoomies) },
    hd: read(storage, 'spot-light-hd:v1'),
    fetch: read(storage, 'spot-fetch-v1'),
    apporteren: read(storage, 'spot-apporteert-v1'),
    classic: read(storage, 'spot-light:v1'),
  };
}

const known = (list, all) => [...new Set(Array.isArray(list) ? list : [])].filter((id) => all.some((x) => x.id === id));
export function load(storage) {
  const s = read(storage, KEY), owned = known(s.owned, THINGS);
  return { earned: known(s.earned, TROPHIES), owned, visited: known(s.visited, GAMES), collar: owned.includes(s.collar) && thing(s.collar).collar ? s.collar : null };
}
export function store(save, storage) { try { storage.setItem(KEY, JSON.stringify(save)); } catch { /* blocked or full: the house forgets */ } }

// Adds newly won trophies to the save and returns them. Earned ones stay, also when a game is reset.
export function collect(save, games) {
  const fresh = TROPHIES.filter((t) => !save.earned.includes(t.id) && t.got(games, save));
  save.earned.push(...fresh.map((t) => t.id));
  return fresh;
}
export const biscuits = (save) => save.earned.length * PAY - save.owned.reduce((a, id) => a + thing(id).price, 0);
export function buy(save, id) {
  if (!thing(id) || save.owned.includes(id) || biscuits(save) < thing(id).price) return false;
  save.owned.push(id);
  if (thing(id).collar) save.collar = id;
  return true;
}
export const collarColour = (save) => (save.collar ? thing(save.collar).collar : 0xc81d1d);
