# IG_Who_Doesn-t_Follow_Back

Lists the Instagram accounts you follow that don't follow you back, from
Instagram's official data export. No login, no scraping, no credentials.

## Agent skills

### Issue tracker

Issues live as GitHub issues in `Damon-Chhun/IG_Who_Doesn-t_Follow_Back`, via the
`gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five canonical roles, each label string equal to its name. See
`docs/agents/triage-labels.md`.

### Domain docs

Single-context: `CONTEXT.md` and `docs/adr/` at the repo root. See
`docs/agents/domain.md`.

### Handoffs

`/handoff` writes to `docs/handoffs/`, named `YYYY-MM-DD-<slug>.md` — not to
`/tmp`. Read the newest one when picking up work. `docs/handoffs/` is gitignored,
so handoffs are local to this machine; the rest of `docs/` is committed.

### Spec

`docs/spec-web-app.md` is the source of truth for the web app, and the tickets
in #8–#19 reference its sections by number. `docs/mockups/mock-a-grid.html` is
the chosen visual direction.
