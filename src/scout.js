// Scouting analytics over pro-play draft data. Every number is a count over real games; nothing is modelled or invented.
// Game record: { t: tournament, d: date, p: patch, b: blue team, r: red team, bb/rb: bans, bp/rp: picks (role order Top..Support),
//                w: 1 blue won / 2 red won, n: game number in the series, m: series (match) id }

export const regionOf = (t) => {
  if (/^LCS\//.test(t)) return 'LCS';
  if (/^LEC\//.test(t)) return 'LEC';
  if (/^LCK\//.test(t)) return 'LCK';
  if (/^LCP\//.test(t)) return 'LCP';
  if (/^CBLOL\//.test(t)) return 'CBLOL';
  if (/First Stand|Mid-Season|World Championship|Americas Cup|Esports World Cup/.test(t)) return 'International';
  return 'Other';
};

export function teamList(games) {
  const c = new Map();
  for (const g of games) { c.set(g.b, (c.get(g.b) || 0) + 1); c.set(g.r, (c.get(g.r) || 0) + 1); }
  return [...c.entries()].map(([team, n]) => ({ team, n })).sort((a, b) => b.n - a.n || a.team.localeCompare(b.team));
}

/** A tournament is flagged Fearless when (almost) no champion repeats inside its series of 3+ games. */
export function detectFearless(games) {
  const byMatch = new Map();
  for (const g of games) { if (!g.m) continue; if (!byMatch.has(g.m)) byMatch.set(g.m, []); byMatch.get(g.m).push(g); }
  const tour = new Map();
  for (const list of byMatch.values()) {
    if (list.length < 3) continue;
    const seen = new Set(); let repeat = false;
    for (const g of list) for (const c of [...g.bp, ...g.rp]) { if (seen.has(c)) repeat = true; seen.add(c); }
    const t = list[0].t; const e = tour.get(t) || { series: 0, clean: 0 };
    e.series++; if (!repeat) e.clean++; tour.set(t, e);
  }
  const out = new Map();
  for (const [t, e] of tour) out.set(t, { ...e, fearless: e.series >= 4 ? e.clean / e.series >= 0.9 : null });
  return out;
}

export function filterGames(games, f = {}, fearlessInfo = null) {
  return games.filter((g) => {
    if (f.regions && f.regions.length && !g.custom && !f.regions.includes(regionOf(g.t))) return false;
    if (f.from && g.d < f.from) return false;
    if (f.to && g.d > f.to) return false;
    if (f.fearlessOnly && fearlessInfo && !g.custom) { const i = fearlessInfo.get(g.t); if (!i || i.fearless !== true) return false; }
    return true;
  });
}

/** champion -> [games played in Top, Jungle, Mid, Bot, Support] (picks are stored in role order) */
export function roleCounts(games) {
  const out = {};
  for (const g of games) for (const arr of [g.bp, g.rp]) arr.forEach((c, r) => { if (r < 5) (out[c] ||= [0, 0, 0, 0, 0])[r]++; });
  return out;
}

const bump = (map, k, win) => { const e = map.get(k) || { n: 0, w: 0 }; e.n++; if (win) e.w++; map.set(k, e); };
const ranked = (map, total) => [...map.entries()].map(([champ, e]) => ({ champ, n: e.n, w: e.w, pct: total ? e.n / total : 0 }))
  .sort((a, b) => b.n - a.n || a.champ.localeCompare(b.champ));

/** the games of one team seen from that team's side */
export function teamRows(games, team) {
  const rows = [];
  for (const g of games) {
    if (g.b !== team && g.r !== team) continue;
    const blue = g.b === team;
    rows.push({
      side: blue ? 'B' : 'R', opp: blue ? g.r : g.b, picks: blue ? g.bp : g.rp, bans: blue ? g.bb : g.rb,
      oppPicks: blue ? g.rp : g.bp, oppBans: blue ? g.rb : g.bb,
      win: g.w === (blue ? 1 : 2), decided: g.w === 1 || g.w === 2, n: g.n, m: g.m, d: g.d, t: g.t, p: g.p,
    });
  }
  return rows;
}

export function profile(games, team) {
  const rows = teamRows(games, team);
  const total = rows.length;
  const picks = new Map(), bans = new Map(), against = new Map();
  const roles = [0, 1, 2, 3, 4].map(() => new Map());
  const early = new Map(), late = new Map();
  let earlyGames = 0, lateGames = 0, earlyPicks = 0, lateUnique = new Set(), earlyUnique = new Set(), latePicks = 0;
  const side = { B: { n: 0, w: 0 }, R: { n: 0, w: 0 } };
  let wins = 0;
  const matches = new Set();
  for (const r of rows) {
    if (r.win) wins++;
    matches.add(r.m);
    side[r.side].n++; if (r.win) side[r.side].w++;
    r.picks.forEach((c, i) => { bump(picks, c, r.win); if (i < 5) bump(roles[i], c, r.win); });
    r.bans.forEach((c) => { if (c) bump(bans, c, r.win); });
    r.oppBans.forEach((c) => { if (c) bump(against, c, r.win); });
    if (r.n === 1) { earlyGames++; r.picks.forEach((c) => { bump(early, c, r.win); earlyUnique.add(c); earlyPicks++; }); }
    if (r.n >= 3) { lateGames++; r.picks.forEach((c) => { bump(late, c, r.win); lateUnique.add(c); latePicks++; }); }
  }
  return {
    team, games: total, matches: matches.size, wins,
    picks: ranked(picks, total), bans: ranked(bans, total), bansAgainst: ranked(against, total),
    roles: roles.map((m) => ranked(m, total)),
    side,
    shift: {
      game1: { games: earlyGames, top: ranked(early, earlyGames), unique: earlyUnique.size, picks: earlyPicks },
      late: { games: lateGames, top: ranked(late, lateGames), unique: lateUnique.size, picks: latePicks },
    },
    recent: rows.slice(-5).map((r) => ({ d: r.d, opp: r.opp, win: r.win, side: r.side })),
  };
}

/** champions the opponent plays most that are still available — the evidence-backed ban/contest list */
export function banTargets(prof, unavailable, n = 8, minGames = 2) {
  return prof.picks.filter((p) => p.n >= minGames && !unavailable.has(p.champ)).slice(0, n);
}

export function intelFor(prof, champ) {
  const p = prof.picks.find((x) => x.champ === champ), b = prof.bans.find((x) => x.champ === champ), a = prof.bansAgainst.find((x) => x.champ === champ);
  return { picks: p ? p.n : 0, wins: p ? p.w : 0, bans: b ? b.n : 0, against: a ? a.n : 0, games: prof.games };
}

export const pct = (x, d = 0) => (100 * x).toFixed(d) + '%';

export function scoutMarkdown(prof, fearlessNote = '') {
  const L = ['## Scouting: ' + prof.team + ' — ' + prof.games + ' games in ' + prof.matches + ' series, ' + prof.wins + ' wins' + (fearlessNote ? ' (' + fearlessNote + ')' : '')];
  const row = (a) => a.map((x) => x.champ + ' ' + x.n + '/' + prof.games + ' (' + pct(x.pct) + ')').join(', ');
  L.push('- Most picked: ' + row(prof.picks.slice(0, 8)));
  L.push('- Most banned by them: ' + row(prof.bans.slice(0, 6)));
  L.push('- Most banned against them: ' + row(prof.bansAgainst.slice(0, 6)));
  const g1 = prof.shift.game1, lt = prof.shift.late;
  if (g1.games && lt.games) L.push('- Series shift: game 1 uses ' + g1.unique + ' different champions in ' + g1.games + ' games; games 3+ use ' + lt.unique + ' in ' + lt.games + ' games.');
  L.push('- Side: blue ' + prof.side.B.w + '/' + prof.side.B.n + ' wins, red ' + prof.side.R.w + '/' + prof.side.R.n + ' wins.');
  return L.join('\n');
}

/** Parse your own games (scrims, tournament-code games) from CSV into the game-record format.
 *  Header: date,tournament,blue,red,blue_bans,red_bans,blue_picks,red_picks,winner,game,series
 *  Lists are separated by ';' and picks go in role order Top;Jungle;Mid;Bot;Support. winner = blue|red. */
export function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter((l) => l.trim());
  if (lines.length < 2) throw new Error('CSV needs a header and at least one row');
  const cells = (l) => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map((x) => x.trim()); };
  const head = cells(lines[0]).map((h) => h.toLowerCase());
  for (const n of ['blue', 'red', 'blue_picks', 'red_picks', 'winner']) if (!head.includes(n)) throw new Error('Missing column: ' + n);
  const list = (v) => (v ? v.split(';').map((x) => x.trim()).filter((x) => x && x.toLowerCase() !== 'none') : []);
  return lines.slice(1).map((l, i) => {
    const c = cells(l), row = Object.fromEntries(head.map((h, j) => [h, c[j] || '']));
    const bp = list(row.blue_picks), rp = list(row.red_picks);
    if (bp.length !== 5 || rp.length !== 5) throw new Error('Row ' + (i + 2) + ': need 5 picks per side');
    const w = row.winner.toLowerCase() === 'blue' ? 1 : row.winner.toLowerCase() === 'red' ? 2 : 0;
    if (!w) throw new Error('Row ' + (i + 2) + ': winner must be blue or red');
    return { t: 'Imported: ' + (row.tournament || 'my games'), d: row.date || '', p: '', b: row.blue, r: row.red, bb: list(row.blue_bans), rb: list(row.red_bans), bp, rp, w, n: Number(row.game) || 1, m: row.series ? 'imp-' + row.series : '', custom: true };
  });
}
export const CSV_TEMPLATE = 'date,tournament,blue,red,blue_bans,red_bans,blue_picks,red_picks,winner,game,series\n2026-12-14,Scrim vs Team X,My Team,Team X,Azir;Vi;Nocturne;Ryze;Jayce,Orianna;Jarvan IV;Gnar;Corki;Bard,Aatrox;Sejuani;Ahri;Jinx;Rell,Renekton;Viego;Syndra;Kai\'Sa;Nautilus,blue,1,scrim-1\n';
