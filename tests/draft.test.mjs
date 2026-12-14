import test from 'node:test';
import assert from 'node:assert/strict';
import * as D from '../src/draft.js';

const fill = (s, gi, champs) => champs.reduce((acc, c) => D.act(acc, gi, c), s);
const g1 = ['Aatrox','Ahri','Akali','Alistar','Amumu','Anivia', 'Ashe','Azir','Bard','Blitzcrank','Brand','Braum', 'Caitlyn','Camille','Cassiopeia','Chogath', 'Corki','Darius','Diana','Draven'];

test('draft has 20 steps: 10 bans, 10 picks, blue first', () => {
  assert.equal(D.STEPS.length, 20);
  assert.equal(D.STEPS.filter((s) => s.type === 'ban').length, 10);
  assert.equal(D.STEPS[0].side, 'B');
  assert.deepEqual(D.STEPS.slice(6, 12).map((s) => s.side + s.n), ['B1','R1','R2','B2','B3','R3']);
  assert.deepEqual(D.STEPS.slice(16).map((s) => s.side + s.n), ['R4','B4','B5','R5']);
});

test('a champion cannot be used twice in one game', () => {
  let s = D.newSeries();
  s = D.act(s, 0, 'Ahri');
  assert.throws(() => D.act(s, 0, 'Ahri'), /Already/);
});

test('bans can be skipped, picks cannot', () => {
  let s = D.newSeries();
  s = D.act(s, 0, null);
  assert.equal(s.games[0].actions[0], null);
  s = fill(s, 0, g1.slice(1, 6));
  assert.throws(() => D.act(s, 0, null), /cannot be skipped/);
});

test('hard fearless locks picks of both teams, bans do not lock', () => {
  let s = D.newSeries({ bestOf: 3, mode: 'hard' });
  s = fill(s, 0, g1);
  s = D.setWinner(s, 0, 'A');
  assert.equal(s.games.length, 2);
  assert.equal(s.games[1].blue, 'B', 'loser picks side (blue)');
  const picks = D.picksOf(s.games[0]);
  assert.equal(picks.A.length + picks.B.length, 10);
  const lockedPick = [...picks.A, ...picks.B][0];
  assert.match(D.blockReason(s, 1, lockedPick), /Fearless/);
  const bannedInG1 = D.bansOf(s.games[0]).A[0];
  assert.equal(D.blockReason(s, 1, bannedInG1), null, 'a champion that was only banned stays available');
});

test('soft fearless only locks a team\'s own picks', () => {
  let s = D.newSeries({ bestOf: 3, mode: 'soft' });
  s = fill(s, 0, g1);
  s = D.setWinner(s, 0, 'B');
  const picks = D.picksOf(s.games[0]);
  assert.ok(D.fearlessLocked(s, 1, 'A').has(picks.A[0]));
  assert.ok(!D.fearlessLocked(s, 1, 'A').has(picks.B[0]));
});

test('standard mode never locks', () => {
  let s = D.newSeries({ bestOf: 3, mode: 'none' });
  s = fill(s, 0, g1); s = D.setWinner(s, 0, 'A');
  assert.equal(D.fearlessLocked(s, 1, 'A').size, 0);
});

test('series ends when a team reaches the majority; changing a result drops later games', () => {
  let s = D.newSeries({ bestOf: 3, mode: 'none' });
  s = D.setWinner(s, 0, 'A'); s = D.setWinner(s, 1, 'A');
  assert.equal(D.seriesWinner(s), 'A');
  assert.equal(s.games.length, 2);
  s = D.setWinner(s, 0, 'B');
  assert.equal(s.games.length, 2);
  assert.equal(D.seriesWinner(s), null);
});

test('undo removes the last action; swap only before start', () => {
  let s = D.newSeries();
  s = D.act(s, 0, 'Ahri'); s = D.undo(s, 0);
  assert.equal(s.games[0].actions.length, 0);
  s = D.swapSides(s, 0); assert.equal(s.games[0].blue, 'B');
  s = D.act(s, 0, 'Ahri');
  assert.throws(() => D.swapSides(s, 0));
});

test('teamAt follows the swapped blue side', () => {
  let s = D.newSeries(); s = D.swapSides(s, 0);
  assert.equal(D.teamAt(s.games[0], 0), 'B');
  assert.equal(D.teamAt(s.games[0], 1), 'A');
});

test('pool depth shrinks as champions are locked', () => {
  const roleCounts = { Ahri: [0,0,9,0,0], Azir: [0,0,5,0,0], Ornn: [8,0,0,0,0] };
  let s = D.newSeries({ bestOf: 3, mode: 'hard' });
  const before = D.poolDepth(s, 0, roleCounts, 'A');
  assert.equal(before[2].total, 2); assert.equal(before[2].left, 2);
  s.games[0].actions = ['x','x2','x3','x4','x5','x6','Ahri'];
  s = D.setWinner(s, 0, 'A');
  const after = D.poolDepth(s, 1, roleCounts, 'A');
  assert.equal(after[2].left, 1);
});
