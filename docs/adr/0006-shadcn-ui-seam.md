# 0006: shadcn/ui behind one UI seam

## Status

Accepted, 2026-11-26. Supersedes the Mantine choice recorded in `CONTEXT.md` and closes the migration tracked by issues #41/#45.

## Context

The views imported `@mantine/*` directly in 25 files (~370 component instances), so swapping the library meant editing every view. The old custom theme was parked in `*_old` files and the app ran vanilla Mantine. The app is mobile-first, has three themes and two densities, has no component tests, and a visual-parity requirement would have made a staged swap slow. The decision was to rebuild the component system around shadcn/ui and treat visual theming as a separate pass; no pixel match to the old look is required.

## Decision

- **One seam.** Views and lib modules import UI primitives only from `src/ui/*`. No source file imports a UI library. `src/ui/index.ts` is a flat re-export of the app-level API; the shadcn/ui specialization lives in `src/ui/shadcn/*` and generated components in `src/components/ui/*`.
- **Stable API at the seam.** The app-level prop names (`size`, `variant`, `loading`, `label`, `data`, style props such as `mih`, `w`, `gap`) stay as they were, so views did not change to learn a new library. `src/ui/shadcn/style.ts` maps those props to CSS; `primitives.tsx`, `inputs.tsx` and `overlays.tsx` map them to shadcn/Radix components. This is deliberate compatibility debt, not a new design language: a later pass can simplify the seam one primitive at a time without touching views.
- **Shell and dates.** `src/ui/shadcn/Shell.tsx` is the only shell (header, side rail, 5-tab bar). `src/ui/dates.tsx` re-exports a shadcn `Calendar`/`react-day-picker` date input and a native time input; dates cross the seam as `YYYY-MM-DD` strings and the calendar is `en-GB`, Monday first.
- **Toasts.** `src/ui/toast.ts` keeps `show`/`error`/`hide` and delegates to sonner; the `Toaster` is mounted once in `src/main.tsx`.
- **Tokens.** Tailwind v4 runs with Preflight in a layer. Stock shadcn tokens: `--background`, `--foreground`, `--primary`, etc. on `:root`, with the `.dark` class (toggled by `src/lib/settings.ts` before paint) for dark mode. No custom theme palettes. Fixed shell dimensions (`--sp-row`, `--sp-header`, `--sp-tabs`) live on `:root`.
- **Deletions.** Mantine packages, its CSS imports, the parked `*_old` theme/shell files and `postcss-preset-mantine` are gone. `useMediaQuery` is now a small local hook behind the seam.

## Consequences

- `npm test`, `npm run lint`, `npm run build` pass; the CSS bundle dropped from ~379 kB to ~99 kB and the JS bundle from ~1.26 MB to ~976 kB.
- The controls use stock shadcn defaults and Geist, with stock light/dark mode only (Auto/Light/Dark in Settings). The earlier custom theme work (three themes, two densities, Gate Board `DESIGN.md` and its `.impeccable` sidecar) was deleted on 2026-12-10 rather than ported; issue #47 was closed as not planned.
- Seam compatibility props are library-shaped (Mantine-era names). They are the seam's concern; views stay agnostic, but a future cleanup should replace them with app-level names one primitive at a time.
- Generated shadcn components keep their own style (double quotes, `cn` package import), while hand-written seam files keep the repo style. Do not hand-edit generated components; re-run the shadcn CLI instead.
