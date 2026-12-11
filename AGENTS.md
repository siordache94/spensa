# Agent Instructions

Read and follow [CLAUDE.md](./CLAUDE.md) for this repository's agent workflow, issue tracker, triage labels, and domain documentation conventions.

## Gotchas

- Never read an event's properties (`e.currentTarget`, …) inside a state updater: React may run the updater after the event is released, and the throw unmounts the app. Read the value first, then pass it.

## Working rules

- Finish the requested workflow in the current turn: chain dependent tool calls in the same turn, and keep going while the next step is executable. Stop only when blocked or genuinely done.
- After any scripted or bulk edit, run `npm run verify` (test + typecheck + lint + build) before reporting success; CSS edits always require the build.
- For large searches, aggregate locally and return counts plus examples; keep full inventories and diffs out of context.
- Subagent prompts state completion as: all assigned commands run, failures fixed or classified pre-existing, final report with results. "Still investigating" is not done.
