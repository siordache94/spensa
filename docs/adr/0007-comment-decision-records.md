# 0007: Decision records harvested from code comments

## Status

Accepted, 2026-12-10. Created by the first `/delete-comment` audit (see
`.claude/skills/delete-comment/SKILL.md`). This ADR collects the non-obvious
decisions that previously lived only as code comments, so the comments can be
deleted over follow-up passes without losing the rationale. Local, field-level
contract comments (null sentinels, return-value meanings) remain in code and
are counted in the comment ratchet baseline (`scripts/comment-baseline.json`);
they migrate here only when they turn out to encode a system-level decision.

## Data & replay core

- **Stock is never stored; it is replayed from facts** (`src/domain/replay.ts`,
  ADR 0001). The markdown parser likewise returns a neutral token tree so text
  is escaped by construction — no HTML ever reaches `dangerouslySetInnerHTML`
  (`src/domain/markdown.ts`).
- **Partial shopping still consumes stock.** `shoppingList` receives meals
  outside the trip's `mealIds`; they consume in the replay but are not bought
  (`src/domain/replay.ts`).
- **Per-meal amounts are normalised once:** creating collects totals for
  `serves` and divides; `qty_per_portion` is the only stored amount
  (`src/domain/mealLines.ts`).
- **Server time decides batch placement** so a wrong phone clock cannot hide a
  batch; `added_at` is display-only (`src/domain/pantryRows.ts`).

## Data layer contracts

- **Query keys are a persisted format** (`src/lib/api/keys.ts`). Changing one
  empties users' caches and breaks paused offline mutations. Auth queries stay
  in-memory only so user id/metadata never survive sign-out.
- **Pages never call `invalidateQueries` directly.** Invalidation fires (not
  awaited) before the caller's `onSuccess` (`src/lib/api/command.ts`).
- **DataPort seam:** plain async, throw `ApiError`, no React/TanStack; add a
  method only when a page needs it (`src/lib/api/port.ts`).
- **Version is read before rows** so a concurrent write can only cause a false
  conflict, never silently drop a partner batch (MR-005;
  `src/lib/api/supabaseAdapter.ts`, `src/lib/api/checkins.ts`).
- **The fake adapter mirrors server rules the app relies on, not the SQL** —
  "keep it as dumb as the real thing is smart" (`src/lib/api/fakeAdapter.ts`).

## Auth, sessions & device trust

- **Offline trust record** stands in for an expired session within a grace
  window; only an online server-confirmed "gone" ends it (MR-007/MR-008;
  `src/lib/deviceTrust.ts`).
- **Password-recovery sessions must not open the app shell** until the password
  is set, and following a recovery link drops the trust record so it cannot
  skip the set-password screen (MR-039).
- **Permission must be requested synchronously in the tap handler;** iOS
  rejects post-await requests (`src/lib/push.ts`).
- **Sign-out teardown is explicit** for all three paths (server-confirmed
  invalid session, explicit sign-out, account deletion): query cache, persisted
  copy, trust record — but never on a transient null session while offline
  (`src/App.tsx`).

## Navigation & shell

- **Back policy ordering:** overlay → dirty guard → route history → platform
  exit, via one shared "gate" history entry so entries never pile up
  (`src/lib/navigation.ts`, MR-051).
- **One question for every exit path** (back, tab tap, reload): dirty forms ask
  "Keep editing / Discard" everywhere (MR-019, MR-051).
- **Undo over confirmation** for mis-taps (didn't-cook, deletes): a short Undo
  toast replaces a confirm dialog (PRODUCT; `src/pages/CheckinModals.tsx`,
  `src/lib/navigation.ts`).

## Shopping & pantry invariants

- **One opaque mutation scope orders ticks and finish** so an undo can never
  overtake its tick, and a finish never overtakes a queued tick (MR-004;
  `src/lib/shopMutations.ts`). Registration must happen before persisted-cache
  restore and must not depend on React-render state.
- **Finish is never queued offline** — a resumed finish would replay the
  version/date captured at tap time (MR-053; `src/lib/useOnline.ts`). Ticks
  may queue.
- **Partner purchases are real and acknowledged, never silently undone**
  (MR-003 both-bought; MR-044 dwell-acknowledge 60% + coyote window).
- **Trips are inferred, not stored,** so both phones see the same list
  (`src/pages/ShopPage.tsx`).
- **Quick corrections write to the draft, never the server;** only the diff is
  saved, never a snapshot (MR-019; `src/pages/PantryPage.tsx`).
- **Draft restore replays onto the fresh base** and never resurrects a batch
  the partner removed; a different household means a different draft
  (MR-013; `src/pages/pantry/usePantryDraftLifecycle.ts`).
- **Event values must be read during dispatch, not inside a state updater:**
  React may run the updater after the event is released, and reading
  `e.currentTarget` then throws and unmounts the app (`AGENTS.md` gotcha;
  `src/lib/slotTimesForm.ts`, `src/pages/SettingsPage.tsx`).

## Notifications & check-ins

- **Soft deletes are UPDATEs RLS then hides,** so realtime row events never
  reach the other phone; sync therefore refetches on `household_events`
  changes (ADR 0003; `src/pages/shop/usePartnerSync.ts`).
- **Daily expiry reminder wrap-over-midnight rule:** `expiry_checked_on`
  records the new day to prevent a 00:15 double-send; already-expired batches
  are excluded (they were reported before) (`src/lib/notify.ts`).
- **Check-in eligibility is a deliberate conjunction** (planned before due
  time, replay-short, yesterday included, nothing older) — an anti-flood
  decision (ADR 0005; `src/lib/checkin.ts`).

## Edge functions & UI seam

- **CORS/JSON helpers live in `_shared/http.ts`, not `push.ts`,** so
  `delete-account` does not pull the web-push/replay bundle into its deploy
  (`supabase/functions/_shared/http.ts`).
- **Service role bypasses RLS,** so soft-deletes are filtered by hand in every
  edge-function query (ADR 0003; `_shared/push.ts`).
- **The UI seam exists so a library swap touches one folder**
  (`src/ui/index.ts`, ADR 0006); Mantine-era prop names in `src/ui/shadcn/*`
  are deliberate compatibility debt, to be simplified one primitive at a time.
- **Guarded storage philosophy:** "the app keeps working, it just forgets" —
  private-mode/quota failures degrade to session-only storage
  (`src/lib/storage.ts`).
- **Formatting uses `Math.round` over `toFixed`** (half-up vs binary-half-down)
  so the three quantity screens agree (`src/lib/format.ts`); **UUIDs use
  `getRandomValues`** because `crypto.randomUUID` needs a secure context and
  the phone runs over LAN http (`src/lib/uuid.ts`).


## Second pass (2026-12-10) — trailing / JSX comments

- **Toaster placement & duration:** top-centre keeps the stack clear of the tab bar and trip pass; errors get 8s to be read (MR-040; `src/main.tsx`).
- **Push permission must be requested synchronously** (`return request()` with no preceding await — an async function runs synchronously to its first await; `src/lib/push.ts`); iPadOS reports as Mac (`MacIntel` + touch), key rotation unsubscribes the old subscription.
- **Expiry is an editable correction** on a pantry batch, part of amending the batch, not of the amount (`src/pages/pantry/IngredientSection.tsx`).
- **Finish button becomes primary once nothing is left to buy** — the trip is done (`src/pages/shop/ShopBody.tsx`).
- **Form-disabled reason stays on screen**, not behind a tap on a control that looks disabled (MR-045; `src/pages/IngredientForm.tsx`).
- **Meals in a since-removed slot still count as eaten**, so keep showing them (`src/pages/PlanPage.tsx`).
- **Partner-sync baseline is taken before the refetch lands**, and changes arriving close together are combined (3s flush; `src/pages/shop/usePartnerSync.ts`).
- **Field null sentinels** (trailing comments in `src/domain/replay.ts`, `src/domain/toBuy.ts`, `src/domain/shoppingView.ts`, `src/lib/api/port.ts`, `src/lib/pushState.ts`, form/pages props): null = to-taste / free-text / uncategorised / soonest-expiring batch / adding-vs-editing; phone-clock timestamps are display-only, server `recordedAt` decides snapshot coverage.
