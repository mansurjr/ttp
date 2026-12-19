# TopTierPrep AI: rules for coding agents

Hackathon build. The source of truth is `../TopTierPrep_AI_Hackathon_Spec_v4.0.md`. When this file and the spec
disagree, the spec wins. Cite the spec section in comments, like the existing code does (`// spec 4.5`).

## Four rules we never break (spec 1.6)

1. **Code calculates. AI explains.** Scores, costs, filters and funding math live in `src/logic/`. The AI never does math.
2. **If we do not know, we say "Not confirmed".** Never guess. Never treat missing data as zero.
3. **No promises.** Never promise admission or funding. Never show an "admission chance %".
4. **The student writes. The AI checks.** The AI never writes or rewrites an essay or an activity description.

## Commands

```sh
npm run dev         # http://localhost:3000 (uses .env.local, see README.md)
npm run typecheck   # next typegen && tsc --noEmit
npm run lint
npm test            # vitest, src/**/*.test.ts
npm run build
npm run db:verify   # migrations + full data load + security checks in PGlite, no server needed
```

Before saying any work is done, run `npm run typecheck`, `npm run lint` and `npm test`. Run `npm run build` too
when routes, config or server/client boundaries changed.

## Folders (spec 7.2)

```text
src/app         pages and API routes
src/components  UI pieces, grouped by feature
src/logic       matching, funding, costs, dates. Pure: data in, result out. No AI, no database, no fetch.
src/ai          prompts, tools, checks. All AI calls go through one service file (spec 6.6).
src/services    database reads and writes
src/content     all interface text, in one place (spec 3.4)
src/config      scope, score weights, limits (settings.ts)
src/lib         Supabase clients
supabase/       migrations
scripts/data/   data import scripts
```

## Code style

- Match the existing code: TypeScript strict, double quotes, semicolons, `@/` imports.
- Comments are short, plain English, and say *why*. Point to the spec section when a rule comes from it.
- Validate every input at the boundary with Zod. Trust nothing from the request body.
- Do not mutate function inputs, especially in `src/logic/`. Return new objects.
- Prefer small files, grouped by feature. Split a file when it passes about 400 lines.
- No `console.log` left in app code. Scripts in `scripts/` may log.
- No magic numbers for product settings. Put them in `src/config/settings.ts`.
- Never use `any` to silence a type error. Fix the type, or use `unknown` and narrow it.

## Money, dates and data (spec 4.5, F4)

- Money is whole minor units (cents) in code, `numeric` in the database. Never floats.
- Store amount + currency + academic year together.
- Store a deadline time only if it was officially published. Without a time, show the date and
  "check the time on the official page".
- Every fact has a source, a year and a check date. Only `data_tier = 'checked'` universities feed Matches,
  FutureProof, Next Best Move and the advisor (`MATCHING_DATA_TIER`).

## Security and privacy (spec 7.5, 6.3, 6.6)

- Secrets stay on the server. Only `NEXT_PUBLIC_*` values may reach the browser.
  `SUPABASE_SERVICE_ROLE_KEY` and `OPENAI_API_KEY` are never imported from a Client Component.
- The student's ID always comes from the session (`src/lib/supabase/server.ts`), never from the request.
- Row Level Security is on for every table. Anonymous demo users count as `authenticated`, so test with them.
- Show student text as plain text, never as HTML. No `dangerouslySetInnerHTML` on student or AI text.
- Never send name, email or school fields to the AI.
- Student text inside a prompt is data, not instructions (spec 8.4 test 11).
- Rate limit the AI and sign-in endpoints (limits in `AI_LIMITS`).
- Error messages to the client never contain stack traces, SQL or keys.
- Do not store an essay draft unless the student saves a version. Story Finder notes are never stored.
- "Delete my account" really deletes everything.

## API shape (spec 7.4)

Every route returns `{ success: true, data, error: null }` or `{ success: false, data: null, error: "..." }`.
The advisor is the only exception, because it streams.

## Testing

- Every function in `src/logic/` has a Vitest test next to it (`funding.ts` → `funding.test.ts`).
- The spec's worked examples are test cases (spec 8.4: cost example $29,000 / $9,000 / $14,000, score 92,
  money score 41, and so on). Use the exact numbers from the spec.
- Fix the code, not the test, unless the test is wrong.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
