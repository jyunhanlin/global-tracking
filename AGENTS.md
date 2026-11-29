## Agent skills

### Issue tracker

Issues live in GitHub Issues for `jyunhanlin/global-tracking`, through the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Workflow

Feature work runs `/grill-with-docs` → `/to-spec` (a GitHub issue) → `/implement #<issue>`. When the spec is too large for one context window, run `/to-tickets` after `/to-spec` and give each ticket its own `/implement`. Hand work to another pane as `/mattpocock-skills:implement #<issue>`; the issue is the only handoff document.
