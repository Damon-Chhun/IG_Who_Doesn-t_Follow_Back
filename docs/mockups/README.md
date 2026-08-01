# Mockups — visual direction

Throwaway static HTML with fabricated data, built 2026-07-31 to settle
[issue #5](https://github.com/Damon-Chhun/IG_Who_Doesn-t_Follow_Back/issues/5).
No parsing, no real logic. Open any of them in a browser; each has an
**Idle / Results / Error** switcher in the black bar at the top, ~312 fabricated
rows, live search, and a working fans toggle. Toggle your OS light/dark setting
to see both themes.

| File | Direction | Outcome |
|---|---|---|
| `mock-a-grid.html` | Card grid — hash-coloured avatar tiles in a responsive auto-fill grid | **Chosen.** Keeps the generated avatars as the visual identity while staying calm across 300+ rows. |
| `mock-b-rows.html` | Dense rows — stat bar, sticky toolbar, 44px numbered rows | Rejected. Read as a developer tool; the avatars became incidental. Its file-by-file *found / missing* error table was salvaged into the spec's refusal `detail` field. |
| `mock-c-editorial.html` | Editorial — serif, paper palette, multi-column, no avatars | Rejected. Most distinctive and cheapest to build, but dropping avatars contradicts a locked constraint. |

These are a **visual reference, not a component library** — match the
proportions, spacing rhythm, and palette; don't port the markup. The binding
description is `docs/spec-web-app.md` §7, which carries the design tokens.
