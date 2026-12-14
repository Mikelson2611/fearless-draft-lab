# Fearless Draft Lab

Draft prep and scouting for League of Legends coaches and analysts, built for the **Cloud9 × JetBrains: Sky's The Limit Hackathon** (Category 2: Macro Scouting & Draft Management System).

In Fearless Draft, a champion picked in one game is locked for the rest of the series. Staff track that in spreadsheets while the draft clock runs. Fearless Draft Lab puts the draft board, the locks and real pro-play evidence on one screen.

**Live app:** https://mikelson2611.github.io/fearless-draft-lab/ · **Demo video:** see the Devpost page

## What it does

- **Draft board** with the real tournament draft order (3 bans, 3 picks, 2 bans, 2 picks per side), Bo1/Bo3/Bo5, side swap, undo, "no ban".
- **Fearless rules**: Hard Fearless (either team's pick locks for both), Soft Fearless (own picks only) or Standard. Bans never lock. The loser picks side next game.
- **Evidence next to the grid**: pick whoever you are preparing against and every champion tile shows how often they picked it (e.g. 10/79 games). A panel lists the ban/contest candidates that are still open, with sample size and win rate.
- **Pool depth**: how many viable champions each role has left after the locks, so you can see which role the series is squeezing.
- **Scout tab**: pick/ban profile of any team in the data: most picked, most banned by them, most banned against them, by role, and game 1 vs game 3+ (does the team change when champions are locked?).
- **Series brief**: one-click Markdown summary of the series, the evidence and open ban candidates.
- **Your own games**: import scrims or tournament-code games as CSV/JSON and scout them with the same views.

## Data (no invented numbers)

- 1,919 pro games from 2026 (LCS, LEC, LCK, LCP, CBLOL, First Stand, MSI, Worlds, EWC, Americas Cup) from the [Leaguepedia](https://lol.fandom.com) Cargo API, CC BY-SA 3.0. Picks are stored in role order Top → Support, which also gives each champion's pro role.
- Champion list and icons: Riot Data Dragon.
- "Fearless-era" tournaments are detected from the data itself (no champion repeats inside series of 3+ games).
- Official GRID data is optional in this hackathon and is not used; the app works from public data. The game-record format in `src/scout.js` is what a GRID adapter would need to produce.

## Run it

```bash
git clone https://github.com/Mikelson2611/fearless-draft-lab
cd fearless-draft-lab
npm start        # http://localhost:8080  (zero dependencies)
npm test         # 16 tests: draft rules, scouting maths, CSV import, dataset sanity
npm run data:fetch   # refresh games.json from Leaguepedia (polite, resumable)
```

### Import your own games (CSV)

```
date,tournament,blue,red,blue_bans,red_bans,blue_picks,red_picks,winner,game,series
```

Lists are separated by `;`, picks go Top;Jungle;Mid;Bot;Support, winner is `blue` or `red`. The Scout tab has a template download.

## Layout

```
index.html, styles.css
src/draft.js   draft order, Fearless locks, series state, pool depth (pure)
src/scout.js   profiles, ban targets, Fearless detection, CSV import (pure)
src/app.js     UI
scripts/       data + champion snapshots, static server
tests/         node --test
```

## Limits

Public stage data only (not scrim data unless you import it). Role comes from the source's pick order. Not affiliated with Riot Games, Cloud9 or JetBrains.

## License

MIT (code). Data attribution and licenses in [NOTICE.md](NOTICE.md).
