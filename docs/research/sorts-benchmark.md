# Sorts benchmark: how the À la une keys behave over the archive

The measurements behind the Brûlant key, the ranked-sorts cap and the
Tout window (ADR-0028). They come from `pnpm backtest:feed`, a free
replay of the `data/` archive at every hourly checkpoint. Re-run it
before changing a half-life, the cap or the default sort.

## Silence half-life (2026-10-30)

408 hourly checkpoints over 18 days. The key is in-window Coverage halved
every half-life since the Story's newest in-window Article. There was no
founding clock yet.

| half-life | lead turns over | top-3 residence (median) | entrants/h in top 20 | top 20 shared with Top's top 20 / with the 12 h chronological list |
|---|---|---|---|---|
| none (pure Coverage) | ~11 h | 17 h | 1 | — / — |
| 3 h | ~4 h | 5 h | 2 | 14 / 10 |
| **6 h (chosen)** | ~6 h | 7 h | 2 | 16 / 9 |
| 12 h | ~8 h | 10 h | 1 | 18 / 7 |

The 12 h chronological list's own lead changed almost every hour, with
a median top-3 residence of 2 h.

## Founding clock, cap and Tout window (2026-11-01, issue #158)

454 hourly checkpoints from 2026-10-12 to 2026-11-01, with a cap of 25.
The founding clock halves the weight every τ since the founding instant
and never resets.

| variant | length (median) | #1 turns over | top-3 residence median / max (h) | new Stories in the top 25 after a 10 h gap |
|---|---|---|---|---|
| Top (pure Coverage) | 56 | 8 %/h | 16 / 90 | 10 |
| Brûlant without a founding clock | 56 | 16 %/h | 5 / 85 | 12 |
| Brûlant τ = 12 h | 56 | 26 %/h | 5 / 30 | 14 |
| **Brûlant τ = 18 h (chosen)** | 56 | 23 %/h | 5 / 44 | 13 |
| Brûlant τ = 24 h | 56 | 21 %/h | 6 / 48 | 13 |
| Brûlant τ = 48 h | 56 | 20 %/h | 7 / 55 | 13 |
| Tout, 24 h window | 36 (25–65) | 74 %/h | 2 / 11 | 15 |

- **Cap.** The uncapped pool held a median of 56 Stories (min 31, max 78
  over 19 days). A cap of 30 showed more distinct Stories over 19 days
  (738 vs 721) and 15 of 30 new per 10 h gap. 25 was the owner's call.
- **Default.** The capped Brûlant and Top lists share 18 of 25 Stories.

## Chronological window (2026-10-24)

Seven days of hourly checkpoints. An 8 h founding window held a median of
12 Stories (p75 17, max 41). A 12 h window held a median of 19 (p75 25,
max 48).
