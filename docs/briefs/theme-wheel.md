# Story brief: Theme wheel

Story: Theme wheel, reusing the spirit wheel's list editor and wheel.
Follow CLAUDE.md orchestration rules: you are the orchestrator. Plan and
verify, delegate implementation to tdd-coder, review to refactor-reviewer,
and the ROADMAP update to tracker-clerk.

Read ROADMAP.md, README.md, index.html, app.js, list-editor.js and
wheel.js first.

## Requirements

Customizing the list (host only, in the lobby before "Start game"):
- A second editable list, "Themes", pre-filled with these defaults:
  Tiki, Brunch, Dessert, Holiday, Sour, Spirit-forward, Low-ABV,
  Color challenge.
- Same rules as the spirit list: add, remove, rename, Reset to defaults,
  trim, ignore blanks, 2-12 entries, gentle "6-8 options works best" hint
  outside 6-8, saved in localStorage under its own key. The existing
  spirit list and its saved key must keep working unchanged.
- Start is blocked unless both lists are valid; say which list is the
  problem.
- Two full editors make the lobby long on a phone. Make each list
  collapsible (e.g. `<details>`, showing the list name and count when
  closed) so the player list and Start stay easy to reach.
- Players see both lists read-only in the lobby, updating live.

Game flow:
- After Start, every phone shows the spirit wheel first, as today.
- After the spirit lands, the host sees "Next: theme wheel" (and can
  still re-spin the spirit before moving on). Tapping it moves every
  phone to the theme wheel.
- Theme wheel works exactly like the spirit wheel: only the host spins,
  result picked with crypto.getRandomValues and broadcast, every phone
  lands on the same slice at about the same time, short slice labels,
  full name in the result. The host can re-spin it.
- Once both have landed, every phone shows a summary card in large
  text: "Spirit: <full name>" and "Theme: <full name>".
- A player who joins or reconnects mid-game lands on the current stage
  with both lists and any results so far.
- Phone-first, fits a portrait screen. No new dependencies, no build step.

## Design note

This is the reuse test. Generalize app.js so game state, messages and
screen elements are keyed by list config (the messages already carry a
list id) instead of adding a second copy of the spirit-only code. Keep
list-editor.js and wheel.js generic. If index.html needs per-list
containers, create them from the configs rather than hard-coding two sets.

## Out of scope

Roles, scoring, round timer, multiple rounds.

## Done means

node --check passes on all JS files, the reviewer reports no unresolved
findings, and the manual test steps (host + 2 phones, including editing
both lists, the Start block naming the bad list, collapsing the editors,
the spirit-then-theme flow, re-spins, the summary card, a mid-game join on
each stage, and reloading the host page keeps both lists) are added to
ROADMAP.md under "Not yet verified". Commit on a story branch, push it,
and open a PR.
