import * as D from './draft.js';
import * as S from './scout.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KEY = 'fearless-draft-lab.v1';

const st = {
  custom: [], base: [],
  tab: 'draft', champs: [], ver: '', byName: new Map(), games: [], fear: new Map(), roleC: {}, unknown: new Set(),
  series: D.newSeries({ bestOf: 3, mode: 'hard', teamA: 'Cloud9', teamB: '' }), gi: 0, scoutOf: 'B',
  f: { regions: [], fearlessOnly: true }, scoutTeam: '', search: '', cls: '', role: '', hideBlocked: false, source: '',
};

function save() { try { localStorage.setItem(KEY, JSON.stringify({ series: st.series, gi: st.gi, scoutOf: st.scoutOf, f: st.f, scoutTeam: st.scoutTeam })); } catch {} }
function load() { try { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); if (j && j.series) Object.assign(st, { series: j.series, gi: Math.min(j.gi || 0, j.series.games.length - 1), scoutOf: j.scoutOf || 'B', f: j.f || st.f, scoutTeam: j.scoutTeam || '' }); } catch {} }

let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2200); }

const icon = (c) => { const m = st.byName.get(c); return m ? 'https://ddragon.leagueoflegends.com/cdn/' + st.ver + '/img/champion/' + m.img : ''; };
const img = (c, cls = '') => (icon(c) ? '<img loading="lazy" alt="' + esc(c) + '" class="' + cls + '" src="' + icon(c) + '" onerror="this.style.visibility=\'hidden\'">' : '');
const usualRole = (c) => { const r = st.roleC[c]; if (!r) return ''; const tot = r.reduce((a, b) => a + b, 0); if (tot < 3) return ''; const i = r.indexOf(Math.max(...r)); return D.ROLES[i]; };

// ---------- derived data ----------
const filtered = () => S.filterGames(st.games, st.f, st.fear);
const opponentName = () => st.series.teams[st.scoutOf];
function oppProfile() { const name = opponentName(); if (!name) return null; const p = S.profile(filtered(), name); return p.games ? p : null; }

// ---------- rendering ----------
function render() {
  document.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.tab === st.tab));
  const dates = st.games.map((g) => g.d).sort();
  $('#datainfo').innerHTML = st.games.length ? esc(st.games.length.toLocaleString()) + ' pro games · ' + esc(dates[0]) + ' → ' + esc(dates[dates.length - 1]) + '<br>Data Dragon ' + esc(st.ver) + ' · ' + esc(st.source) : '';
  const app = $('#app');
  app.innerHTML = st.tab === 'draft' ? viewDraft() : st.tab === 'scout' ? viewScout() : st.tab === 'brief' ? viewBrief() : viewAbout();
  save();
}

function viewSeriesBar() {
  const s = st.series, sc = D.score(s), win = D.seriesWinner(s);
  const teams = S.teamList(st.games).map((t) => '<option value="' + esc(t.team) + '">' + t.n + ' games</option>').join('');
  return '<datalist id="teams">' + teams + '</datalist>' +
    '<div class="bar">' +
    '<label class="teamA" style="padding-left:6px">Team A <input data-f="teamA" list="teams" value="' + esc(s.teams.A) + '" placeholder="e.g. Cloud9"></label>' +
    '<span class="score">' + sc.A + ' – ' + sc.B + '</span>' +
    '<label class="teamB" style="padding-left:6px">Team B <input data-f="teamB" list="teams" value="' + esc(s.teams.B) + '" placeholder="opponent to scout"></label>' +
    '<label>Format <select data-f="bestOf">' + [1, 3, 5].map((n) => '<option value="' + n + '"' + (s.bestOf === n ? ' selected' : '') + '>Bo' + n + '</option>').join('') + '</select></label>' +
    '<label>Rule <select data-f="mode">' + Object.entries(D.MODES).map(([k, v]) => '<option value="' + k + '"' + (s.mode === k ? ' selected' : '') + ' title="' + esc(v) + '">' + esc(v.split(':')[0]) + '</option>').join('') + '</select></label>' +
    '<label>Scout <select data-f="scoutOf"><option value="B"' + (st.scoutOf === 'B' ? ' selected' : '') + '>Team B</option><option value="A"' + (st.scoutOf === 'A' ? ' selected' : '') + '>Team A</option></select></label>' +
    '<span style="flex:1"></span>' +
    '<div class="gtabs">' + s.games.map((g, i) => '<span class="gtab' + (i === st.gi ? ' on' : '') + '" data-act="game" data-i="' + i + '">Game ' + (i + 1) + (g.winner ? ' <small>' + esc(s.teams[g.winner] || g.winner) + ' won</small>' : '') + '</span>').join('') + '</div>' +
    (win ? '<b class="ok">Series: ' + esc(s.teams[win]) + '</b>' : '') +
    '<button class="btn" data-act="undo">Undo</button><button class="btn" data-act="swap" title="Swap sides before the draft starts">Swap sides</button>' +
    '<button class="btn" data-act="new">New series</button><button class="btn" data-act="export">Export</button><button class="btn" data-act="import">Import</button></div>';
}

function slot(game, side, type, n) {
  const i = D.STEPS.findIndex((x) => x.side === side && x.type === type && x.n === n);
  const c = game.actions[i];
  const cur = !D.gameDone(game) && game.actions.length === i;
  const filled = i < game.actions.length;
  const inner = c ? img(c) : filled ? '<span title="no ban">∅</span>' : '';
  return '<div class="slot ' + type + (cur ? ' cur' : '') + '"><div class="ic">' + inner + '</div><div class="nm">' + esc(c || (filled ? 'no ban' : type === 'ban' ? 'ban ' + n : 'pick ' + n)) + '</div></div>';
}
function sideCard(game, side) {
  const team = side === 'B' ? game.blue : D.other(game.blue);
  const bans = [1, 2, 3, 4, 5].map((n) => slot(game, side, 'ban', n)).join('');
  const picks = [1, 2, 3, 4, 5].map((n) => slot(game, side, 'pick', n)).join('');
  return '<div class="side ' + (side === 'B' ? 'blue' : 'red') + '"><h3><span>' + (side === 'B' ? 'BLUE' : 'RED') + ' · ' + esc(st.series.teams[team] || 'Team ' + team) + '</span><span class="mut">Team ' + team + '</span></h3>' +
    '<div class="slots">' + bans + '<span class="gap"></span>' + picks + '</div></div>';
}

function champTile(c, game, prof, curBlock) {
  const lockedHard = D.fearlessLocked(st.series, st.gi, null).has(c.name) && st.series.mode !== 'none';
  const used = D.usedInGame(game).has(c.name);
  const why = curBlock(c.name);
  const blocked = (!!why && why !== 'Draft complete') || used;
  let bd = '';
  if (prof) {
    const x = S.intelFor(prof, c.name);
    if (x.picks) bd = '<span class="bd' + (x.picks / x.games >= 0.2 ? ' hot' : '') + '" title="' + esc(opponentName()) + ' picked ' + c.name + ' in ' + x.picks + ' of ' + x.games + ' games">' + x.picks + '/' + x.games + '</span>';
  }
  return '<div class="champ' + (blocked ? ' blocked' : '') + '" data-act="champ" data-c="' + esc(c.name) + '" title="' + esc(c.name + (usualRole(c.name) ? ' · usually ' + usualRole(c.name) : '')) + '">' +
    img(c.name) + (lockedHard ? '<span class="lock">🔒</span>' : '') + bd + '<div class="n">' + esc(c.name) + '</div></div>';
}

function viewDraft() {
  const s = st.series, game = s.games[st.gi], prof = oppProfile();
  const step = D.stepOf(game);
  const team = step ? D.teamAt(game, D.gameDone(game) ? 0 : game.actions.length) : null;
  const banner = step
    ? '<div class="banner ' + step.side + '">Game ' + (st.gi + 1) + ' · step ' + (game.actions.length + 1) + '/20 — ' + (step.side === 'B' ? 'BLUE' : 'RED') + ' (' + esc(s.teams[team] || 'Team ' + team) + ') ' + step.type.toUpperCase() + ' ' + step.n +
      (step.type === 'ban' ? ' <button class="btn" data-act="noban" style="float:right">No ban</button>' : '') + '</div>'
    : '<div class="banner done">Draft complete — record the winner to unlock the next game.</div>';
  const cb = (name) => D.blockReason(s, st.gi, name);
  let list = st.champs.filter((c) => (!st.search || c.name.toLowerCase().includes(st.search.toLowerCase())) && (!st.cls || c.tags.includes(st.cls)) &&
    (!st.role || (st.roleC[c.name] && st.roleC[c.name][D.ROLES.indexOf(st.role)] >= 3)));
  if (st.hideBlocked) list = list.filter((c) => !cb(c.name) && !D.usedInGame(game).has(c.name));
  const classes = [...new Set(st.champs.flatMap((c) => c.tags))].sort();
  const filters = '<div class="filters"><input data-f="search" placeholder="Search champion" value="' + esc(st.search) + '" style="width:170px">' +
    '<select data-f="cls"><option value="">All classes</option>' + classes.map((c) => '<option' + (st.cls === c ? ' selected' : '') + '>' + c + '</option>').join('') + '</select>' +
    '<select data-f="role"><option value="">Any pro role</option>' + D.ROLES.map((r) => '<option' + (st.role === r ? ' selected' : '') + '>' + r + '</option>').join('') + '</select>' +
    '<label class="mut"><input type="checkbox" data-f="hideBlocked"' + (st.hideBlocked ? ' checked' : '') + '> hide unavailable</label>' +
    '<span class="note">Badge = how often the scouted team picked it (games picked / games sampled)</span></div>';
  const grid = '<div class="grid" id="grid">' + list.map((c) => champTile(c, game, prof, cb)).join('') + '</div>';

  // intel
  const unavailable = new Set([...D.usedInGame(game), ...D.fearlessLocked(s, st.gi, null)]);
  let intel;
  if (prof) {
    const bt = S.banTargets(prof, unavailable, 8);
    intel = '<div class="panel"><h4>Evidence: ' + esc(prof.team) + '</h4><div class="note" style="margin-bottom:6px">' + prof.games + ' games · ' + prof.matches + ' series · ' + prof.wins + ' wins' + (st.f.fearlessOnly ? ' · Fearless-era tournaments only' : ' · all sampled tournaments') + '</div>' +
      '<table><tr><th>Ban / contest candidates still open</th><th class="r">Picked</th><th class="r">Win</th></tr>' +
      (bt.length ? bt.map((x) => '<tr><td><div class="cc">' + img(x.champ) + esc(x.champ) + '</div></td><td class="r">' + x.n + '/' + prof.games + ' <span class="mut">(' + S.pct(x.pct) + ')</span></td><td class="r">' + (x.n ? Math.round((100 * x.w) / x.n) + '%' : '–') + '</td></tr>').join('') : '<tr><td colspan="3" class="mut">No open champion with 2+ picks in this sample.</td></tr>') + '</table></div>';
  } else {
    intel = '<div class="panel"><h4>Evidence</h4><div class="note">Type the opponent in <b>Team ' + st.scoutOf + '</b> (pick from the list) to see their pick/ban evidence here. ' + (opponentName() ? '<span class="bad">No games found for “' + esc(opponentName()) + '” with the current filters.</span>' : '') + '</div></div>';
  }
  const locked = [...D.fearlessLocked(s, st.gi, null)];
  const lockPanel = '<div class="panel"><h4>Fearless locks (' + locked.length + ')</h4>' + (locked.length ? '<div class="chips">' + locked.map((c) => '<span class="chip lk">🔒 ' + esc(c) + '</span>').join('') + '</div>' : '<span class="note">' + (s.mode === 'none' ? 'Standard draft: nothing locks.' : 'Nothing locked yet — locks appear after game 1.') + '</span>') + '</div>';
  const depth = (t) => {
    const d = D.poolDepth(s, st.gi, st.roleC, t);
    return '<td>' + esc(s.teams[t] || 'Team ' + t) + '</td>' + d.map((r) => { const f = r.total ? r.left / r.total : 0; return '<td class="r" title="' + r.left + ' of ' + r.total + ' champions with 3+ pro games in this role"><span class="' + (f < 0.5 ? 'bad' : f < 0.75 ? '' : 'ok') + '">' + r.left + '/' + r.total + '</span></td>'; }).join('');
  };
  const poolPanel = '<div class="panel"><h4>Pool depth (viable champions left)</h4><table><tr><th></th>' + D.ROLES.map((r) => '<th class="r">' + r.slice(0, 3) + '</th>').join('') + '</tr><tr>' + depth('A') + '</tr><tr>' + depth('B') + '</tr></table>' +
    '<div class="note">Viable = champion with 3+ games in that role in the loaded pro data. Shows how fast Fearless shrinks each role.</div></div>';
  const result = '<div class="panel"><h4>Result &amp; notes · game ' + (st.gi + 1) + '</h4><div style="display:flex;gap:6px;margin-bottom:6px;flex-wrap:wrap">' +
    '<button class="btn' + (game.winner === 'A' ? ' pri' : '') + '" data-act="win" data-w="A">' + esc(s.teams.A || 'Team A') + ' won</button>' +
    '<button class="btn' + (game.winner === 'B' ? ' pri' : '') + '" data-act="win" data-w="B">' + esc(s.teams.B || 'Team B') + ' won</button></div>' +
    '<textarea class="notes" data-f="notes" placeholder="Plan / reads for this game">' + esc(game.notes) + '</textarea></div>';

  return viewSeriesBar() + '<div class="strip">' + sideCard(game, 'B') + sideCard(game, 'R') + '</div>' + banner +
    '<div class="layout"><div class="panel">' + filters + grid + '</div><div>' + intel + lockPanel + poolPanel + result + '</div></div>';
}

function bars(list, total, n = 8, showWin = true) {
  if (!list.length) return '<tr><td class="mut">no data</td></tr>';
  return list.slice(0, n).map((x) => '<tr><td><div class="cc">' + img(x.champ) + esc(x.champ) + '</div></td><td class="r">' + x.n + '/' + total + '</td><td style="width:90px"><div class="meter"><i style="width:' + Math.round(x.pct * 100) + '%"></i></div></td><td class="r mut">' + (showWin && x.w !== undefined && x.n ? Math.round((100 * x.w) / x.n) + '% win' : '') + '</td></tr>').join('');
}

function viewScout() {
  const all = st.games;
  const regions = ['LCS', 'LEC', 'LCK', 'LCP', 'CBLOL', 'International'];
  const team = st.scoutTeam || opponentName() || 'Cloud9';
  const g = filtered();
  const prof = S.profile(g, team);
  const teams = S.teamList(g).map((t) => '<option value="' + esc(t.team) + '">' + t.n + ' games</option>').join('');
  const fe = [...st.fear.entries()].filter(([t]) => t).sort();
  const head = '<datalist id="steams">' + teams + '</datalist><div class="bar"><label>Team <input data-f="scoutTeam" list="steams" value="' + esc(team) + '" style="width:200px"></label>' +
    '<span class="mut">Regions:</span>' + regions.map((r) => '<label><input type="checkbox" data-f="region" value="' + r + '"' + (st.f.regions.includes(r) ? ' checked' : '') + '>' + r + '</label>').join('') +
    '<label title="Keep only tournaments where no champion repeats inside 3+ game series (detected from the data)"><input type="checkbox" data-f="fearlessOnly"' + (st.f.fearlessOnly ? ' checked' : '') + '> Fearless-era only</label>' +
    '<button class="btn" data-act="impgames" title="CSV or JSON of your own scrims / games">Import my games</button><button class="btn" data-act="csvtpl">CSV template</button>' + (st.custom.length ? '<button class="btn" data-act="clrgames">Clear ' + st.custom.length + ' imported</button>' : '') + '<span class="note">' + g.length.toLocaleString() + ' of ' + all.length.toLocaleString() + ' games in filter</span></div>';
  if (!prof.games) return head + '<div class="panel">No games for “' + esc(team) + '” with these filters. Pick a team from the list or loosen the filters.</div>';
  const sh = prof.shift;
  const div = (x) => (x.picks ? (x.unique / x.picks * 100).toFixed(0) + '% distinct' : '–');
  const rec = prof.recent.map((r) => '<span class="chip ' + (r.win ? 'ok' : 'bad') + '">' + (r.win ? 'W' : 'L') + ' vs ' + esc(r.opp) + ' (' + r.side + ')</span>').join(' ');
  return head +
    '<div class="panel"><h4>' + esc(prof.team) + '</h4><b>' + prof.games + '</b> games in <b>' + prof.matches + '</b> series · <b>' + prof.wins + '</b> wins · blue ' + prof.side.B.w + '/' + prof.side.B.n + ' · red ' + prof.side.R.w + '/' + prof.side.R.n +
    '<div style="margin-top:6px" class="chips">Last 5: ' + rec + '</div></div>' +
    '<div class="three"><div class="panel"><h4>Most picked</h4><table>' + bars(prof.picks, prof.games, 10) + '</table></div>' +
    '<div class="panel"><h4>Most banned by them</h4><table>' + bars(prof.bans, prof.games, 10, false) + '</table></div>' +
    '<div class="panel"><h4>Most banned against them</h4><table>' + bars(prof.bansAgainst, prof.games, 10, false) + '</table></div></div>' +
    '<div class="panel"><h4>By role (picks are stored in Top → Support order)</h4><div class="three" style="grid-template-columns:repeat(5,1fr)">' +
    prof.roles.map((r, i) => '<div><b>' + D.ROLES[i] + '</b><table>' + bars(r, prof.games, 4) + '</table></div>').join('') + '</div></div>' +
    '<div class="panel"><h4>Does the draft change late in a series?</h4><div class="two"><div><b>Game 1</b> <span class="mut">' + sh.game1.games + ' games · ' + div(sh.game1) + '</span><table>' + bars(sh.game1.top, sh.game1.games, 6) + '</table></div>' +
    '<div><b>Games 3+</b> <span class="mut">' + sh.late.games + ' games · ' + div(sh.late) + '</span><table>' + bars(sh.late.top, sh.late.games, 6) + '</table></div></div>' +
    '<div class="note">“Distinct” = share of picks that are different champions. Small samples are shown as counts so you can judge them.</div></div>' +
    '<div class="panel"><details><summary>Which tournaments look Fearless? (detected from the data)</summary><table><tr><th>Tournament</th><th class="r">Series of 3+ games</th><th class="r">With no repeated champion</th><th class="r">Verdict</th></tr>' +
    fe.map(([t, e]) => '<tr><td>' + esc(t) + '</td><td class="r">' + e.series + '</td><td class="r">' + e.clean + '</td><td class="r">' + (e.fearless === null ? '<span class="mut">too few series</span>' : e.fearless ? '<span class="ok">Fearless</span>' : 'standard') + '</td></tr>').join('') + '</table></details></div>';
}

function briefText() {
  const prof = oppProfile();
  const intel = prof ? S.scoutMarkdown(prof, st.f.fearlessOnly ? 'Fearless-era tournaments only' : 'all sampled tournaments') : '';
  const unavailable = new Set([...D.usedInGame(st.series.games[st.gi]), ...D.fearlessLocked(st.series, st.gi, null)]);
  const bt = prof ? S.banTargets(prof, unavailable, 6) : [];
  const extra = bt.length ? '\n- Open ban/contest candidates for game ' + (st.gi + 1) + ': ' + bt.map((x) => x.champ + ' (' + x.n + '/' + prof.games + ')').join(', ') : '';
  return D.toMarkdown(st.series, { intel: intel + extra }) + '\n\n_Source: Leaguepedia pro-play data (CC BY-SA 3.0) and Riot Data Dragon, via Fearless Draft Lab._\n';
}
function viewBrief() {
  return '<div class="bar"><button class="btn pri" data-act="copy">Copy Markdown</button><button class="btn" data-act="dl">Download .md</button><span class="note">Paste into Notion, Discord, Google Docs or your scrim notes.</span></div><pre class="md" id="md">' + esc(briefText()) + '</pre>';
}

function viewAbout() {
  return '<div class="panel"><h4>What this is</h4><p>A working Fearless Draft organizer for League of Legends coaches and analysts, with scouting evidence from real 2026 pro games right next to the champion grid. Everything runs in your browser; your series are saved locally and can be exported as JSON.</p></div>' +
    '<div class="two"><div class="panel"><h4>Rules implemented</h4><ul><li>Tournament draft order: 3 bans each, 3 picks each, 2 bans each, 2 picks each (20 steps).</li><li>Hard Fearless, Soft Fearless or Standard series (Bo1/Bo3/Bo5); the loser of a game picks side for the next.</li><li>Picked champions lock across games; bans never lock.</li></ul></div>' +
    '<div class="panel"><h4>Where the numbers come from</h4><ul><li>Draft data: <a href="https://lol.fandom.com/wiki/Help:Leaguepedia_API" target="_blank" rel="noopener">Leaguepedia</a> ScoreboardGames (CC BY-SA 3.0): ' + st.games.length.toLocaleString() + ' games.</li><li>Champion list &amp; icons: Riot Data Dragon (' + esc(st.ver) + ').</li><li>Every figure is a count over those games. No win-probability model, no invented data.</li><li>Team B can be any name in the data; you can also import your own scrim games (see README).</li></ul></div></div>' +
    '<div class="panel"><h4>Limits you should know</h4><ul><li>Pro-play data is public stage games only; it is not your scrim data.</li><li>“Role” comes from the pick order in the source data (Top, Jungle, Mid, Bot, Support).</li><li>Fearless-era detection is a heuristic: tournaments where no champion repeats inside 3+ game series.</li><li>Not affiliated with Riot Games, Cloud9 or JetBrains.</li></ul></div>' +
    '<div class="panel"><h4>Unmatched names</h4><span class="note">' + (st.unknown.size ? esc([...st.unknown].join(', ')) : 'All champion names in the data match Data Dragon.') + '</span></div>';
}

// ---------- events ----------
document.addEventListener('click', (e) => {
  const tab = e.target.closest('#tabs button'); if (tab) { st.tab = tab.dataset.tab; render(); return; }
  const el = e.target.closest('[data-act]'); if (!el) return;
  const act = el.dataset.act;
  try {
    if (act === 'champ') {
      const c = el.dataset.c, why = D.blockReason(st.series, st.gi, c);
      if (why) { toast(c + ': ' + why); return; }
      st.series = D.act(st.series, st.gi, c);
    } else if (act === 'noban') st.series = D.act(st.series, st.gi, null);
    else if (act === 'undo') st.series = D.undo(st.series, st.gi);
    else if (act === 'swap') st.series = D.swapSides(st.series, st.gi);
    else if (act === 'game') st.gi = Number(el.dataset.i);
    else if (act === 'win') { st.series = D.setWinner(st.series, st.gi, el.dataset.w); st.gi = Math.min(st.gi + 1, st.series.games.length - 1); }
    else if (act === 'new') { if (confirm('Start a new series? The current one stays in your last export only.')) { st.series = D.newSeries({ bestOf: st.series.bestOf, mode: st.series.mode, teamA: st.series.teams.A, teamB: st.series.teams.B }); st.gi = 0; } }
    else if (act === 'export') download('series.json', JSON.stringify(st.series, null, 2), 'application/json');
    else if (act === 'import') { const i = document.createElement('input'); i.type = 'file'; i.accept = '.json'; i.onchange = async () => { try { const j = JSON.parse(await i.files[0].text()); if (!j.games || !j.teams) throw new Error('not a series file'); st.series = j; st.gi = 0; render(); toast('Series imported'); } catch (err) { toast('Import failed: ' + err.message); } }; i.click(); return; }
    else if (act === 'impgames') { const i = document.createElement('input'); i.type = 'file'; i.accept = '.csv,.json'; i.onchange = async () => { try { const txt = await i.files[0].text(); const add = i.files[0].name.endsWith('.json') ? JSON.parse(txt).map((g) => ({ ...g, custom: true })) : S.parseCsv(txt); st.custom = st.custom.concat(add); localStorage.setItem(KEY + '.custom', JSON.stringify(st.custom)); st.games = st.base.concat(st.custom); recompute(); render(); toast(add.length + ' games imported'); } catch (err) { toast('Import failed: ' + err.message); } }; i.click(); return; }
    else if (act === 'csvtpl') { download('my-games-template.csv', S.CSV_TEMPLATE, 'text/csv'); return; }
    else if (act === 'clrgames') { st.custom = []; localStorage.removeItem(KEY + '.custom'); st.games = st.base.slice(); recompute(); }
    else if (act === 'copy') { navigator.clipboard.writeText(briefText()).then(() => toast('Copied'), () => toast('Copy failed')); return; }
    else if (act === 'dl') { download('series-brief.md', briefText(), 'text/markdown'); return; }
  } catch (err) { toast(err.message); return; }
  render();
});

document.addEventListener('change', (e) => {
  const f = e.target.dataset && e.target.dataset.f; if (!f) return;
  const v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
  if (f === 'teamA') st.series.teams.A = v;
  else if (f === 'teamB') st.series.teams.B = v;
  else if (f === 'bestOf') { st.series.bestOf = Number(v); st.series.games.length = Math.min(st.series.games.length, st.series.bestOf); st.gi = Math.min(st.gi, st.series.games.length - 1); }
  else if (f === 'mode') st.series.mode = v;
  else if (f === 'scoutOf') st.scoutOf = v;
  else if (f === 'cls') st.cls = v;
  else if (f === 'role') st.role = v;
  else if (f === 'hideBlocked') st.hideBlocked = v;
  else if (f === 'fearlessOnly') st.f.fearlessOnly = v;
  else if (f === 'region') { st.f.regions = [...document.querySelectorAll('input[data-f=region]:checked')].map((x) => x.value); }
  else if (f === 'scoutTeam') st.scoutTeam = v;
  else if (f === 'notes') { st.series.games[st.gi].notes = v; save(); return; }
  render();
});
document.addEventListener('input', (e) => {
  if (e.target.dataset && e.target.dataset.f === 'search') {
    st.search = e.target.value; const pos = e.target.selectionStart; render();
    const i = $('input[data-f=search]'); if (i) { i.focus(); i.setSelectionRange(pos, pos); }
  }
});

function download(name, text, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); }

// ---------- boot ----------
function recompute() {
  const names = new Set(); st.games.forEach((g) => [...g.bp, ...g.rp, ...g.bb, ...g.rb].forEach((c) => c && names.add(c)));
  st.unknown = new Set([...names].filter((n) => !st.byName.has(n)));
  st.fear = S.detectFearless(st.base); st.roleC = S.roleCounts(st.games);
}
async function boot() {
  const [champs, data] = await Promise.all([fetch('data/champions.json').then((r) => r.json()), fetch('data/games.json').then((r) => r.json())]);
  st.champs = champs.champs; st.ver = champs.version; st.byName = new Map(st.champs.map((c) => [c.name, c]));
  st.base = data.games; try { st.custom = JSON.parse(localStorage.getItem(KEY + '.custom') || '[]'); } catch { st.custom = []; }
  st.games = st.base.concat(st.custom); st.source = data.source.split(' ')[0] + ' ' + data.fetched;
  recompute(); load(); render();
}
boot().catch((e) => { $('#app').innerHTML = '<div class="panel bad">Could not load data: ' + esc(e.message) + '</div>'; });
window.__fdl = { st, D, S };
