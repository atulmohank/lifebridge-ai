# LIFEBridge AI — Claude Code guide (same content as AGENTS.md)

LIFEBridge helps an overwhelmed person turn a messy crisis description (text, photo/screenshot,
voice; English, Hindi, Hinglish) into one clear next step and a message responders can use.
Calm, warm, reassuring. Never alarming, never cluttered.

## What the grader scores (keep every change pointed at these)

1. **Code Quality** — small typed modules, pure functions, no duplication, Prettier formatted.
2. **Security** — API key only on the server, strict input validation, size/format limits,
   sanitized errors, no logging of request bodies, CSP headers, no invented phone numbers.
3. **Efficiency** — client-side image downscaling, one Gemini call per analysis (plus at most
   one retry for transient errors), request timeouts, schemas/constants built once, small
   bundle, self-hosted fonts.
4. **Testing** — Vitest unit + integration tests with coverage thresholds, Playwright e2e with
   axe accessibility checks at 390px and 1440px.
5. **Accessibility** — WCAG 2.2 AA: labels, focus rings, 44px targets, `aria-live` only on
   regions that change, colour never the only signal, reduced motion respected.
6. **Problem Alignment** — urgency, first action, review/correction, verified resources,
   shareable bilingual hand-off, honest "Unverified" labelling, no-AI fallback.

## How the repo is laid out

| Path                              | What it holds                                                                                                                                                                                                                             |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `api/analyze.ts`                  | Vercel serverless entry point. Thin adapter: 405 for non-POST, same-origin check and per-IP rate limit (`server/guards.ts`), then the handler. Logs only `{code, status}` on 5xx.                                                         |
| `server/handler.ts`               | Pure request pipeline: zod-validate request → size checks → one Gemini call (one retry for 503s or malformed output; never for rate limits, timeouts or blocked answers) → zod-validate output → `sanitizeAnalysis` → `applyCorrections`. |
| `server/gemini.ts`                | `@google/genai` client, `responseJsonSchema`, 12 s timeout. Default model `gemini-3.5-flash-lite`.                                                                                                                                        |
| `server/prompt.ts`                | System instruction and user prompt (typed text fenced as data). JSON schema derived from the zod schema.                                                                                                                                  |
| `shared/`                         | Code used by both browser and server: `schema.ts` (zod), `limits.ts`, `errors.ts` (error classification), `resources.ts` + `resources.json` (verified directory), `phoneScrub.ts`.                                                        |
| `src/lib/`                        | Pure client logic: `session.ts` (reducer), `fields.ts` (outdated detection), `report.ts` (call script, report, redaction), `api.ts`, `validation.ts`, `media.ts`, `examples.ts`, hooks.                                                   |
| `src/components/ui/`              | Shared components: `Button`, `Card`, `Badge`, `Sheet`, `Icon`, `ScrollText`.                                                                                                                                                              |
| `src/features/`                   | Screens: `describe/`, `act/`, `handoff/`, `shell/` (sticky header, stage strip).                                                                                                                                                          |
| `src/i18n/strings.ts`             | All interface text in English and Hindi.                                                                                                                                                                                                  |
| `src/index.css`                   | Tailwind v4 `@theme` design tokens (the only place colours are defined).                                                                                                                                                                  |
| `tests/unit`, `tests/integration` | Vitest + Testing Library. `tests/integration/correction.test.tsx` covers correction and re-analysis.                                                                                                                                      |
| `e2e/`                            | Playwright + `@axe-core/playwright`, projects `mobile-390` and `desktop-1440`, API mocked with `page.route`.                                                                                                                              |
| `scripts/`                        | `screenshots.mjs` (README images), `verify-deployed.mjs` (real voice/photo/text check against a deployed URL), `make-example-image.mjs` (fictional forwarded-message screenshot).                                                         |

## Engineering rules

- Discriminated unions for request/result state: `idle | loading | success | partial | error`
  (`src/lib/session.ts`). `partial` = a re-analysis failed and the earlier plan is kept, marked
  outdated.
- Validate all external data with zod (Gemini output, request bodies, API responses, resource
  JSON). Never cast to bypass validation; `as const` is the only allowed assertion (enforced by
  `@typescript-eslint/consistent-type-assertions`).
- Pure functions, explicit return types, no shared mutable state (`Object.assign` and
  `localStorage` are banned by ESLint `no-restricted-syntax`).
- Prettier formatting, max line length 100. Small readable components. Never cram lines.
- Design tokens live in `src/index.css`; components use token class names only. Shared UI goes
  through `src/components/ui/`. No raw hex colours in components, no duplicated class strings.
- One module each: resource resolution (`shared/resources.ts`), error classification
  (`shared/errors.ts`), report formatting (`src/lib/report.ts`). No duplicated logic.
- Typed retryable vs permanent errors (`AppError` with `code`, `retryable`, `httpStatus`);
  user-facing messages come from one table in `server/handler.ts`.
- `aria-live` / `role="status"` only on regions that actually change.
- Every installed dev tool runs in CI: ESLint (typescript-eslint strict, sonarjs, jsx-a11y,
  react-hooks), Prettier, knip, jscpd, Vitest with coverage, Playwright with axe.

## Safety rules (non-negotiable)

- Never fabricate emergency contacts. Resource numbers come only from `shared/resources.json`,
  each verified on an official government page (`sourceUrl`, `verifiedAt`). Numbers that cannot
  be confirmed on an official page are left out.
- Gemini returns resource **ids** only; the server drops unknown ids and always puts 112 first.
- Every phone-number-like string in AI prose is scrubbed unless it is in the directory.
- Facts the person confirmed override the model's fields, and contradictions about them are
  dropped (`applyCorrections`).
- All AI output is labelled "Unverified — confirm with authorities".
- Never claim help has been dispatched. Unknowns stay unknown.
- No persistent crisis history (no localStorage of reports). Secrets live in `.env.local`
  (git-ignored) and Vercel environment variables only.

## Commands

| Task                                           | Command                                                                                                                                                       |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dev (UI + API)                                 | `npm run dev` — Vite serves the UI and `/api/analyze` through a dev middleware that runs the same `server/handler.ts`; needs `GEMINI_API_KEY` in `.env.local` |
| Lint                                           | `npm run lint`                                                                                                                                                |
| Format check                                   | `npm run format:check`                                                                                                                                        |
| Typecheck                                      | `npm run typecheck`                                                                                                                                           |
| Dead code                                      | `npm run knip`                                                                                                                                                |
| Duplication                                    | `npm run dup`                                                                                                                                                 |
| Unit + integration with coverage (80/80/80/70) | `npm run test:coverage`                                                                                                                                       |
| Everything above + build                       | `npm run check`                                                                                                                                               |
| E2E + axe                                      | `npm run e2e` (builds and previews on port 4173; set `E2E_BASE_URL` to test a deployed URL)                                                                   |

## Deployment

The Vercel project is connected to the GitHub repository; every push to `main` deploys to
production. `main` is the only branch. GitHub Actions (`.github/workflows/ci.yml`) runs lint →
format → typecheck → knip → jscpd → coverage → build → Playwright + axe on every push.
