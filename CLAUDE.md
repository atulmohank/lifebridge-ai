# LIFEBridge AI — Claude Code guide (mirrors AGENTS.md)

LIFEBridge helps an overwhelmed person turn a messy crisis description (text, photo/screenshot,
voice; English, Hindi, Hinglish) into one clear next step and a message responders can use.
Calm, warm, reassuring. Never alarming, never cluttered.

## What the grader scores (keep every change pointed at these)

1. **Code Quality** — small typed modules, pure functions, no duplication, Prettier formatted.
2. **Security** — API key only on the server, strict input validation, size/format limits,
   sanitized errors, no logging of request bodies, CSP headers, no invented phone numbers.
3. **Efficiency** — client-side image downscaling, one Gemini call per analysis, request
   timeout, cached schemas/constants, small bundle, self-hosted fonts.
4. **Testing** — Vitest unit + integration tests with coverage thresholds, Playwright e2e with
   axe accessibility checks at 390px and 1440px.
5. **Accessibility** — WCAG 2.2 AA: labels, focus rings, 44px targets, `aria-live` only on
   regions that change, colour never the only signal, reduced motion respected.
6. **Problem Alignment** — urgency, first action, review/correction, verified resources,
   shareable bilingual hand-off, honest "Unverified" labelling, no-AI fallback.

## Engineering rules

- Discriminated unions for request/result state: `idle | loading | success | partial | error`.
- Validate all external data with zod (Gemini output, request bodies, resource JSON). Never
  cast to bypass validation; `as const` is the only allowed assertion.
- Pure functions, explicit return types, no shared mutable state (no `Object.assign` on shared
  objects).
- Prettier formatting, max line length 100. Small readable components. Never cram lines.
- Theme tokens (`src/index.css` `@theme`) and shared components (`Button`, `Card`, `Badge`,
  `Sheet`). No magic hex colours in components, no duplicated class strings.
- One module each: resource resolution (`shared/resources.ts`), error classification
  (`shared/errors.ts`), report formatting (`src/lib/report.ts`). No duplicated logic.
- Typed retryable vs permanent errors; consistent status values; stable IDs.
- `aria-live` only on regions that actually change.
- Every installed dev tool is used (ESLint, Prettier, knip, jscpd, Vitest, Playwright, axe).

## Safety rules (non-negotiable)

- Never fabricate emergency contacts. Resource numbers come only from `shared/resources.json`,
  each verified on an official government page (`sourceUrl`, `verifiedAt`).
- Gemini returns resource **ids** only; the server drops unknown ids.
- Every phone-number-like string in AI prose is scrubbed unless it is in the directory.
- All AI output is labelled "Unverified — confirm with authorities".
- Never claim help has been dispatched. Unknowns stay unknown.
- No persistent crisis history (no localStorage of reports). Secrets live in `.env.local` and
  Vercel env vars only.

## Commands

| Task               | Command                                                             |
| ------------------ | ------------------------------------------------------------------- |
| Dev (UI + API)     | `npm run dev` (Vite) — API needs `vercel dev` or the Vite dev proxy |
| Lint               | `npm run lint`                                                      |
| Typecheck          | `npm run typecheck`                                                 |
| Dead code          | `npm run knip`                                                      |
| Duplication        | `npm run dup`                                                       |
| Unit + integration | `npm run test:coverage`                                             |
| E2E + axe          | `npm run e2e`                                                       |
