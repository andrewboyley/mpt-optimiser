## Context

Alignment takes sessions from a bounded table. A table expires, and every refresh needs a human. A scheduled job that opens pull requests also needs a human, and GitHub disables scheduled workflows after 60 days of inactivity.

## Goals / Non-Goals

**Goals:** Sessions for any window, with nothing to renew. Correct handling of closures the rules do not know. Same path for a second market.
**Non-goals:** Price verification changes, mixed-market portfolios, FX, early-close handling (shortened days are sessions).

## Decisions

1. **Rules, not a list.** Sessions are weekdays minus public holidays from a maintained library, computed for the requested window. The JSE profile names the holiday set, weekday mask and timezone. Shared code holds no market literals.
2. **Evidence (2026-12-15).** Weekdays minus the South African public holidays reproduce the 1,249 JSE sessions shipped for 2023 to 2027 exactly, including the three ad hoc closures (2023-12-15, 2024-05-29, 2026-11-04) that `exchange_calendars` XJSE misses. JSE calendar PDFs verify only; their terms restrict redistribution, so nothing is copied.
3. **Closures self-correct from data.** A rule session where every instrument has no price is an exchange closure. Drop it and report it in the result. A session missing for only some instruments fails closed with a per-instrument error and is never filled or silently shortened.
4. **Single-instrument limit.** One instrument cannot tell a closure from a data gap. Analysis fails closed with a message naming the date.
5. **No clock dependence.** Time is injected at the seams. Tests fake the clock in 2031 and 2040 to show nothing expires.

## Risks / Trade-offs

A library that lags a new decree is corrected by the data rule, except for the single-instrument case, which fails closed. Library licence and maintenance are checked at selection.
