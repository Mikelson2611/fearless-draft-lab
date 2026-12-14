// Draft engine: tournament draft order + Fearless Draft rules. Pure functions, no DOM.
// Blue = 'B', Red = 'R'. Teams in a series are 'A' and 'B' (sides swap between games).

export const STEPS = [
  // ban phase 1
  { side: 'B', type: 'ban', n: 1 }, { side: 'R', type: 'ban', n: 1 },
  { side: 'B', type: 'ban', n: 2 }, { side: 'R', type: 'ban', n: 2 },
  { side: 'B', type: 'ban', n: 3 }, { side: 'R', type: 'ban', n: 3 },
  // pick phase 1
  { side: 'B', type: 'pick', n: 1 }, { side: 'R', type: 'pick', n: 1 }, { side: 'R', type: 'pick', n: 2 },
  { side: 'B', type: 'pick', n: 2 }, { side: 'B', type: 'pick', n: 3 }, { side: 'R', type: 'pick', n: 3 },
  // ban phase 2
  { side: 'R', type: 'ban', n: 4 }, { side: 'B', type: 'ban', n: 4 },
  { side: 'R', type: 'ban', n: 5 }, { side: 'B', type: 'ban', n: 5 },
  // pick phase 2
  { side: 'R', type: 'pick', n: 4 }, { side: 'B', type: 'pick', n: 4 },
  { side: 'B', type: 'pick', n: 5 }, { side: 'R', type: 'pick', n: 5 },
];

export const MODES = {
  hard: 'Hard Fearless: a champion picked by either team is gone for the rest of the series',
  soft: 'Soft Fearless: a team cannot re-pick its own earlier picks',
  none: 'Standard draft: no series restriction',
};
export const ROLES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support'];

export const other = (t) => (t === 'A' ? 'B' : 'A');

export function newGame(blue) { return { blue, actions: [], winner: null, notes: '' }; }

export function newSeries({ bestOf = 3, mode = 'hard', teamA = 'Cloud9', teamB = 'Opponent' } = {}) {
  return { bestOf, mode, teams: { A: teamA, B: teamB }, games: [newGame('A')], version: 1 };
}

/** which series team (A/B) acts at step i of a game */
export function teamAt(game, i) { return STEPS[i].side === 'B' ? game.blue : other(game.blue); }
export function sideOf(game, team) { return game.blue === team ? 'B' : 'R'; }
export const gameDone = (game) => game.actions.length >= STEPS.length;
export const stepOf = (game) => (gameDone(game) ? null : STEPS[game.actions.length]);

/** champions each team picked in a game: {A:[...], B:[...]} in pick order */
export function picksOf(game) {
  const out = { A: [], B: [] };
  game.actions.forEach((c, i) => { if (c && STEPS[i].type === 'pick') out[teamAt(game, i)].push(c); });
  return out;
}
export function bansOf(game) {
  const out = { A: [], B: [] };
  game.actions.forEach((c, i) => { if (STEPS[i].type === 'ban') out[teamAt(game, i)].push(c); });
  return out;
}
export const usedInGame = (game) => new Set(game.actions.filter(Boolean));

/** champions locked by Fearless rules before game index gi, for the given team (or both when team omitted) */
export function fearlessLocked(series, gi, team) {
  const locked = new Set();
  if (series.mode === 'none') return locked;
  for (let g = 0; g < gi; g++) {
    const p = picksOf(series.games[g]);
    if (series.mode === 'hard') { p.A.forEach((c) => locked.add(c)); p.B.forEach((c) => locked.add(c)); }
    else if (team) p[team].forEach((c) => locked.add(c));
    else { p.A.forEach((c) => locked.add(c)); p.B.forEach((c) => locked.add(c)); }
  }
  return locked;
}

/** why a champion cannot be chosen at the current step, or null if it can */
export function blockReason(series, gi, champ) {
  const game = series.games[gi];
  if (gameDone(game)) return 'Draft complete';
  if (usedInGame(game).has(champ)) return 'Already picked or banned in this game';
  const step = STEPS[game.actions.length];
  const team = teamAt(game, game.actions.length);
  if (step.type === 'pick' && fearlessLocked(series, gi, team).has(champ)) return 'Locked by Fearless rule';
  if (step.type === 'ban') {
    const a = fearlessLocked(series, gi, 'A').has(champ), b = fearlessLocked(series, gi, 'B').has(champ);
    if (a && b) return 'Locked for both teams (Fearless)';
  }
  return null;
}

const clone = (x) => JSON.parse(JSON.stringify(x));

/** apply a champion (or null = no ban) at the current step; returns a new series */
export function act(series, gi, champ) {
  const s = clone(series);
  const game = s.games[gi];
  if (gameDone(game)) throw new Error('Draft complete');
  if (champ === null) {
    if (STEPS[game.actions.length].type !== 'ban') throw new Error('A pick cannot be skipped');
  } else {
    const why = blockReason(series, gi, champ);
    if (why) throw new Error(why);
  }
  game.actions.push(champ);
  return s;
}
export function undo(series, gi) { const s = clone(series); s.games[gi].actions.pop(); return s; }

export function score(series) {
  const sc = { A: 0, B: 0 };
  series.games.forEach((g) => { if (g.winner) sc[g.winner]++; });
  return sc;
}
export const winsNeeded = (series) => Math.ceil(series.bestOf / 2);
export function seriesWinner(series) {
  const sc = score(series), need = winsNeeded(series);
  return sc.A >= need ? 'A' : sc.B >= need ? 'B' : null;
}

/** record the winner of game gi; opens the next game (loser picks side) when the series continues */
export function setWinner(series, gi, winner) {
  const s = clone(series);
  s.games[gi].winner = winner;
  s.games.length = gi + 1; // changing a result invalidates later games
  if (!seriesWinner(s) && s.games.length < s.bestOf) s.games.push(newGame(other(winner)));
  return s;
}
export function swapSides(series, gi) {
  const s = clone(series);
  if (s.games[gi].actions.length) throw new Error('Sides can only be swapped before the draft starts');
  s.games[gi].blue = other(s.games[gi].blue);
  return s;
}

/** pool depth: for each role, how many "viable" champions (>= minGames pro games in that role) are still available to team */
export function poolDepth(series, gi, roleCounts, team, minGames = 3) {
  const locked = fearlessLocked(series, gi, team);
  const used = usedInGame(series.games[gi]);
  return ROLES.map((role, r) => {
    let total = 0, left = 0;
    for (const [champ, counts] of Object.entries(roleCounts)) {
      if (counts[r] >= minGames) { total++; if (!locked.has(champ) && !used.has(champ)) left++; }
    }
    return { role, total, left };
  });
}

export function toMarkdown(series, ctx = {}) {
  const L = [];
  const name = (t) => series.teams[t];
  const sc = score(series);
  L.push('# ' + name('A') + ' vs ' + name('B') + ' — Bo' + series.bestOf + ' (' + MODES[series.mode].split(':')[0] + ')');
  L.push('Score: ' + name('A') + ' ' + sc.A + ' – ' + sc.B + ' ' + name('B'));
  series.games.forEach((g, gi) => {
    const p = picksOf(g), b = bansOf(g);
    L.push('', '## Game ' + (gi + 1) + ' — blue: ' + name(g.blue) + (g.winner ? ' — winner: ' + name(g.winner) : ''));
    L.push('- ' + name('A') + ' picks: ' + (p.A.join(', ') || '—') + ' | bans: ' + (b.A.map((c) => c || '(none)').join(', ') || '—'));
    L.push('- ' + name('B') + ' picks: ' + (p.B.join(', ') || '—') + ' | bans: ' + (b.B.map((c) => c || '(none)').join(', ') || '—'));
    if (g.notes) L.push('- Notes: ' + g.notes);
  });
  if (ctx.intel) L.push('', ctx.intel);
  return L.join('\n');
}
