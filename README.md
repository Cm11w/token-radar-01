# Token Radar

[![make.fun](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![Rank](https://make.fun/badge/token-radar-01/Cm11w/token-radar-01/rank.svg)](https://make.fun/bounty/token-radar-01)
[![Reward](https://make.fun/badge/token-radar-01/Cm11w/token-radar-01/reward.svg)](https://make.fun/bounty/token-radar-01)

Entry for make.fun's token-radar-01 ("Build the best token launch radar").
Model `radar-7-size-weighted-comps`: a comparable-based implied value for
every protocol in the sealed snapshot that records no token.

## What it does

`main.ts` (Node 22, standard library only, no network) reads the sealed
snapshot and writes the submission's output: `board.json`, a dashboard, four
screenshots, and the dossier the scorer rebuilds and compares byte for byte.

The board ranks 198 pre-token protocols by implied token value and covers
all 40 watchlist protocols. Each value is priced from the snapshot's own
figures — never from a hand-written list of names:

- **Comparables.** 119 traded peers (positive market cap and TVL, a
  CoinGecko id, non-CEX) give market-cap-to-TVL ratios. Every ratio is
  winsorized into the market's own P5–P95 caps (0.0077x–5.8331x) before any
  median is taken, so one extreme token cannot set a price.
- **Size weighting.** A comparable is evidence about protocols its own
  size, so each peer's weight fades by a factor of e per decade of TVL
  distance from the protocol being priced. The category's size-weighted
  median is shrunk toward the market multiple (0.2460x) with weight
  S/(S+4), where S is the summed size weight. One small peer can no longer
  price a giant: the largest protocol's nearest comparable is 200x smaller,
  so the market median carries most of its price and its band says so.
- **Snapshot factors.** The calibrated multiple is adjusted by 7-day TVL
  growth (window −60%..+120%, half-weighted), time running with no token
  recorded (0.6 at day 0 to 1.0 at 1,095 days), and chain breadth (+2% per
  extra chain, at most five).
- **Honest bands.** Every value carries an uncertainty band from the
  standard error of the size-weighted median at evidence mass S, and a
  High/Medium/Low confidence label that follows the evidence near that
  protocol's own size — not the raw peer count. Each detail page also shows
  what the protocol would be worth at the market multiple alone, so the
  category's contribution is visible.
- **Farm plans.** Eight steps per protocol, each with its cost and time:
  a fresh wallet proven with a $10 test deposit, a core position sized by
  the model's own confidence (a Low-confidence price starts at half size),
  a second position, a decision gate whose threshold is that protocol's
  own number, a weekly action, a dollar TVL exit line 30% under today's
  TVL, a hold, and a verify-and-log step that re-checks whether a token
  has since launched. Nothing claims a points program or an airdrop; the
  plans farm the protocol's own activity.

## Dashboard

Five hash-routed views, no network: the board (search, category/chain/
confidence filters, watchlist and early-find toggles, sortable columns
including Multiple and Confidence, mini band bars), a detail page per
protocol (value breakdown, launch ledger, traded peers with size evidence,
sensitivity to the market multiple, the farm plan), the calibration table
(every fitted multiple with its peer TVL range), live tokens kept apart
from the ranked board, and a method page that states the formula, names
every function, lists what was measured, works the rank-1 row end to end,
and says what the radar cannot know.

## Determinism

Two runs on the same snapshot write byte-identical output: every sort
tie-breaks by slug, and no clock, randomness or network is consulted. The
model was verified by an independent reimplementation that recomputes
every row's value and band from the snapshot alone.

## Layout

- `main.ts` — entry point; writes board, dashboard, screenshots, dossier
- `lib/model.ts` — the value model (radar-7-size-weighted-comps)
- `lib/farm.ts` — the eight-step farm plans
- `dashboard/` — `index.html`, `app.css`, `app.js` (no network references)
- `vendor/makefun-board.ts` — the vendored board/dossier writer
- `screenshots/` — the four dashboard views, rendered from real output

## License

MIT. See `LICENSE`.
