import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as S from '../src/scout.js';

const mk = (o) => ({ t: 'LCS/2026 Season/X', d: '2026-03-01', p: '26.5', b: 'A', r: 'B', bb: [], rb: [], bp: ['a','b','c','d','e'], rp: ['f','g','h','i','j'], w: 1, n: 1, m: 'm1', ...o });

test('profile counts picks, bans and wins from the team\'s own side', () => {
  const games = [mk({}), mk({ b: 'B', r: 'A', bp: ['x','y','z','u','v'], rp: ['a','b','c','d','e'], bb: ['q'], rb: ['k'], w: 1, n: 2 })];
  const p = S.profile(games, 'A');
  assert.equal(p.games, 2); assert.equal(p.wins, 1);
  const a = p.picks.find((x) => x.champ === 'a'); assert.equal(a.n, 2); assert.equal(a.w, 1);
  assert.equal(p.bansAgainst[0].champ, 'q');
  assert.equal(p.bans[0].champ, 'k');
  assert.deepEqual(p.side.B, { n: 1, w: 1 }); assert.deepEqual(p.side.R, { n: 1, w: 0 });
});

test('role counts use pick order Top..Support', () => {
  const rc = S.roleCounts([mk({})]);
  assert.deepEqual(rc.c, [0, 0, 1, 0, 0]);
  assert.deepEqual(rc.j, [0, 0, 0, 0, 1]);
});

test('fearless detection: no repeats across 3+ game series', () => {
  const games = [];
  for (let s = 0; s < 5; s++) for (let n = 1; n <= 3; n++) games.push(mk({ m: 's' + s, n, bp: [1,2,3,4,5].map((i) => 'c' + s + n + i), rp: [1,2,3,4,5].map((i) => 'd' + s + n + i) }));
  assert.equal(S.detectFearless(games).get('LCS/2026 Season/X').fearless, true);
  const rep = []; for (let s = 0; s < 5; s++) for (let n = 1; n <= 3; n++) rep.push(mk({ m: 's' + s, n }));
  assert.equal(S.detectFearless(rep).get('LCS/2026 Season/X').fearless, false);
});

test('banTargets skips unavailable champions and tiny samples', () => {
  const games = [mk({}), mk({ m: 'm2' }), mk({ m: 'm3', bp: ['z','b','c','d','e'] })];
  const p = S.profile(games, 'A');
  const t = S.banTargets(p, new Set(['b']), 5, 2);
  assert.ok(!t.find((x) => x.champ === 'b'));
  assert.ok(!t.find((x) => x.champ === 'z'), 'one pick is below the minimum sample');
  assert.equal(t[0].champ, 'c');
});

test('bundled dataset is sane', () => {
  const d = JSON.parse(readFileSync(new URL('../data/games.json', import.meta.url), 'utf8'));
  const ch = JSON.parse(readFileSync(new URL('../data/champions.json', import.meta.url), 'utf8'));
  const names = new Set(ch.champs.map((c) => c.name));
  assert.ok(d.games.length > 1000);
  for (const g of d.games) {
    assert.equal(g.bp.length, 5); assert.equal(g.rp.length, 5);
    for (const c of [...g.bp, ...g.rp, ...g.bb, ...g.rb]) assert.ok(names.has(c), 'unknown champion ' + c);
  }
  assert.ok(S.profile(d.games, 'Cloud9').games > 20);
});

test('CSV import parses a row in the documented format and rejects bad rows', () => {
  const rows = S.parseCsv(S.CSV_TEMPLATE);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].bp.length, 5); assert.equal(rows[0].w, 1); assert.equal(rows[0].custom, true);
  assert.throws(() => S.parseCsv('blue,red,blue_picks,red_picks,winner\nA,B,a;b,c;d,blue'), /5 picks/);
  assert.throws(() => S.parseCsv('x\n1'), /Missing column/);
});
