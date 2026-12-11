---
name: delete-comment
description: Audit every comment in a codebase or directory, categorise it (Tautology / Excuse / Stale / Decision Record), delete the worthless ones, file issues for excuses, move decision records into an ADR, and ratchet the total comment count down. Use when asked to clean up comments, reduce comment noise, or repeat the comment-ratchet pass.
---

# /delete-comment — comment audit & ratchet

Goal: comments are guilty until proven innocent. A comment earns its place only
if it records a decision, an invariant, or a non-obvious *why* that the code
itself cannot say. Everything else is deleted.

## 1. Inventory

Count comment lines per area first (exclude `node_modules`, `dist/`, and
**generated code** — in this repo `src/components/ui/**` is shadcn CLI output
and is never hand-edited, so it is out of scope):

```sh
grep -rn --include='*.ts' --include='*.tsx' --include='*.css' -E '^\s*(//|/\*|\*)' src supabase/functions scripts
```

Or just run the ratchet script, which prints the count and the baseline:

```sh
npm run lint:comments
```

## 2. Categorise every comment

| Category | Meaning | Action |
|---|---|---|
| **Tautology** | Repeats what the code already visibly says | Delete |
| **Stale** | References removed code, old architecture, superseded behaviour | Delete |
| **Excuse** | Justifies a hack/workaround/limitation so it can stay | Delete the comment **and file a GitHub issue** to fix the underlying hack |
| **Decision Record** | Non-obvious why / tradeoff / invariant a reader couldn't infer | Move into an ADR (`docs/adr/NNNN-<slug>.md`), then delete the comment |

Rules of thumb:

- Header comments stating a module's contract, invariants, or boundaries are
  usually Decision Records — keep the substance in the ADR, delete the comment.
- When torn between Tautology and Decision Record, treat it as a Decision
  Record. When torn between Stale and Decision Record, record it as a Decision
  Record flagged "possibly stale".
- Inline comments inside a function that explain *sequencing* ("must run before
  X because Y") are Decision Records; comments that narrate *steps* ("now we
  fetch the rows") are Tautologies.
- `TODO`/`FIXME`/`HACK`/`XXX` are Excuses by default.

## 3. Delete

- Delete the comment text only — never code. Tidy doubled blank lines.
- Run `npm test && npx tsc -b` after each area. If a test asserts on comment
  text (rare), report it rather than forcing.

## 4. Excuses → issues

For each Excuse: delete the comment, then file one GitHub issue per hack:

```sh
gh issue create --title "<short imperative fix title>" \
  --body "Excuse comment found at <file>:<line> during /delete-comment audit:\n\n> <verbatim comment>\n\nThe implementation it excuses: <one-line description>. Remove the workaround and the need for the comment."
```

## 5. Decision Records → ADR

Append/insert into `docs/adr/0007-comment-decision-records.md` (create it on
first use), one entry per record:

```md
### <file> — <short title>
> <verbatim comment, trimmed to the decision>

Why it matters: <one line>.
```

Then delete the original comments.

## 6. Ratchet

`scripts/check-comments.mjs` counts comment lines in hand-written code
(excluding generated `src/components/ui/**`) and fails if the count exceeds
`scripts/comment-baseline.json`. It runs as part of `npm run lint`.

After a successful pass, lower the baseline and commit both together:

```sh
node scripts/check-comments.mjs --write-baseline
```

The baseline may only go **down**. Raising it requires a PR justification
explaining why new comments are Decision Records that couldn't live in an ADR
or an issue instead.

## 7. Report

Per area: comments audited, deleted by category, lines removed. Lists of
created issues (#s) and ADR entries. New baseline number. Estimate of remaining
shed if all remaining comments were deleted (baseline → 0, minus generated-code
comments which are out of scope).
