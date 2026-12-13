# LIFEBridge AI — from crisis to action

LIFEBridge turns a messy crisis description (typed text, a photo or screenshot, a voice note;
English, हिंदी or Hinglish) into **one clear next step**, verified emergency contacts and a
bilingual message responders can use. Calm, warm and honest: everything the AI says is marked
_Unverified — confirm with authorities_, and the app never claims help has been dispatched.

**Live app:** https://lifebridge-ai-seven.vercel.app
**Repository:** https://github.com/atulmohank/lifebridge-ai
[![CI](https://github.com/atulmohank/lifebridge-ai/actions/workflows/ci.yml/badge.svg)](https://github.com/atulmohank/lifebridge-ai/actions/workflows/ci.yml)

## Contents

1. [What it does](#what-it-does)
2. [Screenshots](#screenshots)
3. [Try it in 60 seconds](#try-it-in-60-seconds)
4. [How it works](#how-it-works) (architecture, journey, data flow, safety pipeline)
5. [How I used AI](#how-i-used-ai)
6. [Real-world impact](#real-world-impact)
7. [Limits](#limits)
8. [Evaluation map](#evaluation-map)
9. [Run it locally](#run-it-locally)
10. [License](#license)

## What it does

| Step         | What the person sees                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Describe** | One composer: text box, _Add photo or screenshot_, a tap-to-start / tap-to-stop voice recorder with duration, playback and delete (audio-file upload if the mic fails). Three fictional _Try an example_ chips. No sign-up, no category picker.                                                                                                                                                                                                                                                                                                                                                                              |
| **Act**      | Urgency badge (colour + icon + word) with a one-line reason, essential warnings, and a hero **Do this now** card with step 1 large and the rest behind _See all steps_. One review panel: _What we understood_ (editable location, who is affected, what happened, number of people), _Still missing_ chips and a **contradiction spotlight** when the inputs disagree. Official contact cards that are visually distinct from AI output. Each step can be marked **done** (kept in memory, added with its time to the report as _Actions already taken_), and **Read the plan aloud** speaks the steps in English or Hindi. |
| **Hand off** | A call script in English and Hindi (_"I'm reporting an incident near … We do not yet know …"_) and a structured bilingual report. _Review before sharing_ lets the person leave out names and the exact location, or add a callback number, with a live preview. Copy, Share to WhatsApp (only on tap) and Download/Print.                                                                                                                                                                                                                                                                                                   |

Always on screen: a sticky **Call 112** bar and the **EN | हिं** language switch.

Correcting a key fact (location, what happened, number of people) marks the plan **Outdated**.
_Update my plan_ re-analyses with the person's corrections as ground truth. If that fails, the
correction is kept and the old steps stay clearly marked as outdated. If the AI is unavailable
altogether, the person still sees Call 112, their own input and the verified contacts.

## Screenshots

All screenshots are of the deployed app with live Gemini output, using the fictional
"mixed-up location" example (a Hinglish message plus a forwarded screenshot naming a different
place).

| Phone (390 px)                                                                                                                                  | Desktop (1440 px)                                                                                                                  |
| ----------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| <img src="docs/screenshots/mobile-1-describe.png" width="260" alt="Describe screen on a phone">                                                 | <img src="docs/screenshots/desktop-1-describe.png" width="560" alt="Describe screen on desktop with examples beside the composer"> |
| <img src="docs/screenshots/mobile-2-act.png" width="260" alt="Act screen on a phone with urgency, Do this now and the contradiction spotlight"> | <img src="docs/screenshots/desktop-2-act.png" width="560" alt="Act screen on desktop: main action left, review panel right">       |
| <img src="docs/screenshots/mobile-4-handoff.png" width="260" alt="Bilingual call script and report on a phone">                                 | <img src="docs/screenshots/desktop-4-handoff.png" width="560" alt="Hand-off screen on desktop">                                    |
| <img src="docs/screenshots/mobile-5-share.png" width="260" alt="Review before sharing sheet">                                                   | <img src="docs/screenshots/desktop-3-corrected.png" width="560" alt="Plan after the person resolved the contradiction">            |

## Try it in 60 seconds

1. Open the [live app](https://lifebridge-ai-seven.vercel.app) on a phone or desktop.
2. Tap **Mixed-up location (Hinglish + screenshot)**, then **Get my next step**.
3. See the urgency, the first action and _Your inputs disagree_: the typed message says
   Sector 14, the forwarded screenshot says Sector 41.
4. Pick one with **Use this**. The plan is marked _Outdated_; tap **Update my plan**.
5. Tap **Prepare a message for responders**, then **Review before sharing** and tick
   _Leave out the exact location_.
6. Try **Tap to record** and describe something out loud, or switch to **हिं**.

## How it works

### Architecture

```mermaid
flowchart LR
  subgraph Browser["Browser (React + TypeScript)"]
    C[Composer<br/>text · photo · voice] --> D[Client-side checks<br/>type · size · JPEG downscale]
    D --> R[Session reducer<br/>idle / loading / success / partial / error]
    R --> UI[Act and Hand-off screens]
    UI --> RF[report.ts<br/>call script + report + redaction]
  end
  subgraph Vercel["Vercel serverless /api/analyze"]
    H[handler.ts<br/>zod request validation] --> G[gemini.ts<br/>one call, JSON schema, 12 s timeout]
    G --> V[zod output validation]
    V --> S[Safety pipeline<br/>resource ids · phone scrub · corrections]
  end
  R -- "POST JSON (no key in browser)" --> H
  S -- "validated analysis" --> R
  G <--> GM[(Gemini 3.5 Flash-Lite)]
  DIR[(resources.json<br/>verified gov numbers)] --> S
  DIR --> UI
```

### Journey

```mermaid
stateDiagram-v2
  [*] --> Describe
  Describe --> Act: Get my next step
  Act --> Act: edit a key fact → Outdated
  Act --> Act: Update my plan (corrections sent)
  Act --> Fallback: AI unavailable
  Fallback --> Act: Try again
  Fallback --> Describe: Edit my description
  Act --> HandOff: Prepare a message
  HandOff --> Share: Review before sharing
  Share --> HandOff: Close
  HandOff --> Act: Back to the plan
  HandOff --> Describe: Start over
```

### Data flow

```mermaid
sequenceDiagram
  participant P as Person
  participant B as Browser
  participant F as /api/analyze
  participant G as Gemini
  P->>B: text + photo + voice note
  B->>B: validate type/size, downscale photo, base64
  B->>F: { text, image, audio, language, helpingOther, corrections? }
  F->>F: zod-validate request, size limits
  F->>G: system rules + fenced input + media (JSON schema output)
  G-->>F: JSON
  F->>F: zod-validate, retry once if transient, sanitise, apply corrections
  F-->>B: { ok: true, analysis } or { ok: false, error: { code, retryable, message } }
  B->>P: urgency, Do this now, review panel, verified contacts
  P->>B: corrects a field / resolves a contradiction
  B->>F: same input + corrections
  F-->>B: consistent new plan (or error → old plan kept, marked Outdated)
```

### Safety and resource pipeline

```mermaid
flowchart TD
  A[Gemini JSON] --> B{zod schema valid?}
  B -- no --> B1[retry once] --> B2{valid?}
  B2 -- no --> E[typed error bad_model_output → no-AI fallback]
  B -- yes --> C[resourceIds: keep only ids in resources.json, 112 always first]
  B2 -- yes --> C
  C --> D[Scan every prose field for phone-number patterns]
  D --> D1{number in verified directory?}
  D1 -- yes --> K[keep]
  D1 -- no --> X["replace with [number removed]"]
  K --> F[Person's confirmed facts overwrite fields; contradictions about them dropped]
  X --> F
  F --> UI[UI: AI cards labelled Unverified · official cards with source link and check date]
```

Every number in [`shared/resources.json`](shared/resources.json) was checked on an official
government page on 13 Dec 2026 (112 on mha.gov.in, 181 on missionshakti.wcd.gov.in, 1098 on
missionvatsalya.wcd.gov.in, 1930 on cybercrime.gov.in, 14416 on telemanas.mohfw.gov.in).
Numbers that could not be confirmed on an official page (for example 108 and 102, which vary by
state) were left out on purpose.

## How I used AI

- **Gemini in the product.** One `generateContent` call per analysis with a system instruction,
  the person's text fenced as data (`<<< … >>>`) to blunt prompt injection, the photo and voice
  note as inline parts, and `responseJsonSchema` derived from the same zod schema the server
  validates with ([`server/prompt.ts`](server/prompt.ts)). Gemini returns resource **ids**
  only; it never supplies phone numbers. I chose **Gemini 3.5 Flash-Lite** after measuring:
  about 3 s per analysis against 10–40 s for larger models, which matters when someone is
  waiting in a crisis. The model is a Vercel environment variable, so it can be swapped.
- **AI as a coding partner.** I built this with Claude Code as a pair programmer. I set the
  rules up front in [`AGENTS.md`](AGENTS.md) and [`CLAUDE.md`](CLAUDE.md) (grader
  categories, discriminated-union state, no casts, one module per concern). Every change went
  through ESLint (with sonarjs and jsx-a11y), knip, jscpd, Vitest and Playwright + axe before it
  was accepted. Real bugs caught this way: re-analysis returning a contradiction the person had
  already resolved (fixed server-side in `applyCorrections`), transient Gemini 503s (one
  bounded retry), and a 1 px horizontal overflow at 390 px that only the deployed e2e run found.

## Real-world impact

In a crisis, people lose minutes deciding what to do first and then struggle to tell a
responder where they are and what happened. Information arrives mixed up: a typed message, a
photo, a voice note, a screenshot forwarded from a group that may be wrong.

- **One first action, fast.** The first step appears in about 3 seconds, large, in the
  person's language.
- **Fewer wrong addresses.** Forwarded screenshots are tagged and disagreements are shown, not
  silently resolved. The person decides, and the call script and report follow their decision.
- **Better calls to 112.** The call script gives the operator location, what happened, the
  number of people and, honestly, what is still unknown.
- **Safe sharing.** Names and the exact location can be removed before a report goes to a
  family WhatsApp group.
- **Trust.** Only numbers verified on government sites are shown, each with its source and
  check date. Invented numbers in AI text are removed automatically.

## Limits

- LIFEBridge is not an emergency service and does not contact anyone. AI output can be wrong;
  it is labelled as unverified everywhere.
- The verified directory is national only. State numbers (such as 108 ambulances) are left out
  until they can be verified per state.
- Voice notes are capped at 90 seconds and 1.5 MB; photos are downscaled to 1280 px.
- The model is asked for at most 6 steps; answers with up to 8 are still accepted. Confirmed
  facts are limited to 200 characters (location, who is affected), 400 (what happened) and 40
  (number of people); a longer value is flagged for the person to shorten, never cut.
- It needs a network connection for analysis. Without one, the no-AI fallback still shows
  Call 112, the person's own input and the verified contacts.
- Nothing is stored: no accounts, no history, no localStorage. Closing the tab clears it.
- Hindi output quality depends on the model; the call script and report always include both
  languages so the person can choose.
- Abuse protection on `/api/analyze` is deliberately simple
  ([`server/guards.ts`](server/guards.ts)): about 10 requests a minute per IP in an in-memory
  sliding window, plus a same-origin check that rejects cross-site browser requests. The window
  lives in each serverless instance, so it is not shared across instances or cold starts, and
  callers that send no `Origin` header (such as curl) are only rate-limited. A shared store
  (for example Redis) or a WAF rule would be needed for strict limits at scale.

## Evaluation map

| Claim                                                                                  | Where in the code                                                                                                                                                           | How to verify                                                                                                          |
| -------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Gemini key never reaches the browser                                                   | [`api/analyze.ts`](api/analyze.ts), [`server/gemini.ts`](server/gemini.ts)                                                                                                  | Search the built `dist/` for the key: absent. Requests go to `/api/analyze` only.                                      |
| Request and model output validated with zod, no casts                                  | [`shared/schema.ts`](shared/schema.ts), [`server/handler.ts`](server/handler.ts), ESLint rule `consistent-type-assertions: never` in [`eslint.config.js`](eslint.config.js) | `npm run lint`, [`tests/unit/handler.test.ts`](tests/unit/handler.test.ts)                                             |
| Upload limits and formats (jpg/png/webp, webm/mp3/m4a)                                 | [`shared/limits.ts`](shared/limits.ts), [`src/lib/validation.ts`](src/lib/validation.ts), [`src/lib/media.ts`](src/lib/media.ts)                                            | [`tests/unit/client.test.ts`](tests/unit/client.test.ts); upload a GIF in the app                                      |
| Rate limit, same-origin check, 405 for non-POST, no body logging                       | [`server/guards.ts`](server/guards.ts), [`api/analyze.ts`](api/analyze.ts)                                                                                                  | [`tests/unit/apiRoute.test.ts`](tests/unit/apiRoute.test.ts), [`tests/unit/guards.test.ts`](tests/unit/guards.test.ts) |
| Only verified resources; unknown ids dropped                                           | [`shared/resources.ts`](shared/resources.ts), [`shared/resources.json`](shared/resources.json)                                                                              | [`tests/unit/resources.test.ts`](tests/unit/resources.test.ts)                                                         |
| Invented phone numbers removed from AI prose                                           | [`shared/phoneScrub.ts`](shared/phoneScrub.ts), `sanitizeAnalysis` in [`server/handler.ts`](server/handler.ts)                                                              | [`tests/unit/phoneScrub.test.ts`](tests/unit/phoneScrub.test.ts)                                                       |
| Typed retryable vs permanent errors, sanitised messages                                | [`shared/errors.ts`](shared/errors.ts)                                                                                                                                      | [`tests/unit/errors.test.ts`](tests/unit/errors.test.ts)                                                               |
| State as a discriminated union (idle/loading/success/partial/error)                    | [`src/lib/session.ts`](src/lib/session.ts)                                                                                                                                  | [`tests/unit/session.test.ts`](tests/unit/session.test.ts)                                                             |
| Correction → Outdated → consistent re-analysis; failure keeps the correction           | [`src/lib/fields.ts`](src/lib/fields.ts), `applyCorrections` in [`server/handler.ts`](server/handler.ts)                                                                    | Integration test [`tests/integration/correction.test.tsx`](tests/integration/correction.test.tsx)                      |
| No-AI fallback with 112, input and contacts                                            | [`src/features/act/Fallback.tsx`](src/features/act/Fallback.tsx)                                                                                                            | [`tests/integration/journey.test.tsx`](tests/integration/journey.test.tsx), e2e Hindi fallback test                    |
| Review-before-sharing redaction                                                        | [`src/lib/report.ts`](src/lib/report.ts), [`src/features/handoff/ShareSheet.tsx`](src/features/handoff/ShareSheet.tsx)                                                      | [`tests/unit/report.test.ts`](tests/unit/report.test.ts)                                                               |
| WCAG 2.2 AA at 390 px and 1440 px                                                      | [`e2e/journey.spec.ts`](e2e/journey.spec.ts) (axe on every screen, no horizontal scroll)                                                                                    | `npm run e2e`; CI job _E2E + axe_                                                                                      |
| Deliberate desktop layout                                                              | `lg:grid-cols-[7fr_5fr]` in [`ActScreen.tsx`](src/features/act/ActScreen.tsx)                                                                                               | e2e test _layout adapts_ asserts side-by-side at 1440 px and stacked at 390 px                                         |
| Security headers (CSP, nosniff, no-referrer, permissions)                              | [`vercel.json`](vercel.json)                                                                                                                                                | `curl -I https://lifebridge-ai-seven.vercel.app`                                                                       |
| Efficiency: one call, 12 s timeout, single retry, downscaled images, self-hosted fonts | [`server/gemini.ts`](server/gemini.ts), [`server/handler.ts`](server/handler.ts), [`src/lib/media.ts`](src/lib/media.ts)                                                    | Network tab: one POST per analysis                                                                                     |
| No persistent crisis history                                                           | ESLint `no-restricted-syntax` bans `localStorage`                                                                                                                           | `npm run lint`                                                                                                         |
| Every dev tool is used                                                                 | [CI workflow](.github/workflows/ci.yml): lint → format → typecheck → knip → jscpd → coverage (thresholds 80/80/80/70) → build → Playwright + axe                            | Actions tab                                                                                                            |
| Tested on the deployed app with text, image and voice                                  | [`scripts/verify-deployed.mjs`](scripts/verify-deployed.mjs) (fake microphone → real MediaRecorder → Gemini)                                                                | `node scripts/verify-deployed.mjs <url> <voice.wav> <photo.png>`                                                       |

## Run it locally

```bash
npm install
cp .env.example .env.local   # add GEMINI_API_KEY
npm run dev                  # Vite serves the UI and /api/analyze with the same handler
npm run check                # lint, typecheck, knip, jscpd, tests with coverage, build
npx playwright install chromium && npm run e2e
```

Stack: Vite, React 19, TypeScript (strict), Tailwind CSS v4 tokens, zod, `@google/genai` in a
Vercel serverless function, Vitest, Playwright with `@axe-core/playwright`, ESLint, Prettier,
knip, jscpd.

## License

[MIT](LICENSE). Example scenarios and the forwarded-message screenshot are fictional.
