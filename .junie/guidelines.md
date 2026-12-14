# Project guidelines (for Junie / any coding agent)

- Vanilla JavaScript ES modules, no build step, no runtime dependencies. Keep it that way.
- Pure logic lives in `src/draft.js` (draft rules) and `src/scout.js` (analytics). Keep them free of DOM code and covered by `npm test`.
- Every number shown to a coach must be a count over real games in `data/games.json`. Never add invented or modelled data.
- Dark theme. UI text in English.
- Run `npm test` before every commit. Refresh data with `npm run data:fetch` (rate-limited, resumable).
