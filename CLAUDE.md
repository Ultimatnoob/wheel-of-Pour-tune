# Wheel of Pour-tune: working rules

## What this is
A same-room browser game for phones. Static HTML/CSS/JS, PeerJS (WebRTC) for phone-to-phone connections, no game server. Progress lives in ROADMAP.md.

## Orchestration
- The Opus orchestrator owns requirements, planning and verification. It does not write production code beyond trivial one-line fixes.
- Route each job to the cheapest model that can do it:
  - `tdd-coder` (Sonnet): implementation of a story
  - `tdd-coder-lite` (Haiku): mechanical changes
  - `refactor-reviewer` (Sonnet): review after implementation
  - `tracker-clerk` (Haiku): ROADMAP.md and README.md updates
  - Opus only when the task needs it, with a stated reason.
- Subagents get focused briefs and return evidence: the files they changed and the actual verification output.
- No TDD for this project. Verify with `node --check app.js` and stated manual browser steps.
- One story per session, then `/clear`.

## Verification
- A story is "done" only after the reviewer has run and the manual steps are recorded in ROADMAP.md under "Not yet verified" if they haven't been run.
- Never mark a browser or two-phone test as passed unless someone actually ran it.
