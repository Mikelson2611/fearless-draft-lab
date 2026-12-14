// Fetches pro-play draft data (picks/bans per game) from Leaguepedia's public Cargo API (CC BY-SA 3.0)
// and writes data/games.json. Polite: sequential, delayed, retries with backoff. Resumable via data/.cache/.
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
const API = 'https://lol.fandom.com/api.php';
const UA = 'fearless-draft-lab/0.1 (open-source hackathon project; github.com/Mikelson2611/fearless-draft-lab)';
const PAGES = JSON.parse(readFileSync(new URL('./tournaments.json', import.meta.url), 'utf8'));
mkdirSync('data/.cache', { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FIELDS = 'OverviewPage,DateTime_UTC,Team1,Team2,Team1Bans,Team2Bans,Team1Picks,Team2Picks,Patch,Winner,N_GameInMatch,MatchId';
async function q(page, offset) {
  const where = "OverviewPage='" + page.replace(/'/g, "''") + "'";
  const url = API + '?action=cargoquery&format=json&tables=ScoreboardGames&fields=' + FIELDS + '&limit=500&offset=' + offset + '&order_by=DateTime_UTC&where=' + encodeURIComponent(where);
  for (let attempt = 0; attempt < 8; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    const j = await res.json().catch(() => ({}));
    if (j.cargoquery) return j.cargoquery.map((x) => x.title);
    const wait = 15000 * (attempt + 1);
    console.log('  retry', page, j.error && j.error.code, 'in', wait / 1000, 's');
    await sleep(wait);
  }
  throw new Error('failed ' + page);
}
const all = [];
for (const page of PAGES) {
  const cf = 'data/.cache/' + page.replace(/[^a-z0-9]+/gi, '_') + '.json';
  let rows;
  if (existsSync(cf)) rows = JSON.parse(readFileSync(cf, 'utf8'));
  else {
    rows = [];
    for (let off = 0; ; off += 500) { const t = await q(page, off); rows.push(...t); await sleep(4000); if (t.length < 500) break; }
    writeFileSync(cf, JSON.stringify(rows));
  }
  console.log(page, rows.length);
  all.push(...rows);
}
// normalise
const split = (s) => (s ? s.split(',').map((x) => x.trim()).filter((x) => x && x !== 'None') : []);
const games = all.filter((g) => g.Team1Picks && g.Team2Picks).map((g) => ({
  t: g.OverviewPage, d: g['DateTime UTC'].slice(0, 10), p: g.Patch || '',
  b: g.Team1, r: g.Team2, bb: split(g.Team1Bans), rb: split(g.Team2Bans),
  bp: split(g.Team1Picks), rp: split(g.Team2Picks), w: Number(g.Winner) || 0,
  n: Number(g['N GameInMatch']) || 1, m: g.MatchId || '',
}));
games.sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
writeFileSync('data/games.json', JSON.stringify({ source: 'Leaguepedia (lol.fandom.com) Cargo table ScoreboardGames, CC BY-SA 3.0', fetched: new Date().toISOString().slice(0, 10), games }));
console.log('games', games.length);
