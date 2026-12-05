# Rules for every agent working in this repo

Read `PLAN.md` §2 (architecture), §4 (contracts) and your task card in §5 before writing code.

1. Edit **only** the files your task card says you own. Never edit `src/contracts.js`, `src/main.js` or `package.json` unless your card says so; ask in your summary instead.
2. Follow the signatures and event names in `src/contracts.js` exactly.
3. `src/sim/**` must be pure: no `three`, `window`, `document`, `Math.random` (use `src/sim/rng.js`), and the same seed + inputs must give the same result.
4. No allocations inside per-frame loops (`stepSim`, crowd sync, fx updates). Reuse arrays and pools.
5. Before finishing: `npm test && npm run build` must pass. Do **not** commit: the orchestrator reviews and commits on your branch.
9. Do not list or read anything outside your working directory.
6. Assets: use only files under `public/assets/` (CC0). Do not copy code from repos without a license. Code adapted from `knowledge/code/crowd-cannon` (MIT) must keep its notice.
7. This is an original game. Never use the names, art or level layouts of Mob Control or other commercial games.
8. `knowledge/` is read-only reference material. Never run or install anything from it.
