# TopTierPrep AI

An admissions copilot for students from Central Asia with strong scores and a small budget. A student enters
their grades, test scores and family budget and sees which universities they can realistically **enter and pay
for**, with a source for every fact and a plan for what to do next.

## What it does

- **Matches**: universities sorted into Matches, Not Yet (with the score that unlocks them) and Not a Fit.
- **Cost X-Ray and FutureProof**: what the family would really pay, with and without scholarships, year by
  year, and what happens if an award is lost.
- **Next Best Move**: the one change (a score, a country, a start year) that opens the most real options.
- **University Explorer**: 2,400+ universities with filters. Five are checked by hand; the rest come from
  official US government data (College Scorecard).
- **AI advisor and AI profile report**: answer questions using only our checked data. Every price and date on
  the answer cards comes from the database, not from the AI.

Code calculates every number. The AI only explains those numbers, never calculates them. The app never shows an
admission chance.

## Tech stack

Next.js 16 (App Router) with TypeScript, Tailwind CSS, Radix UI, Supabase (Postgres, Auth, Row Level Security),
Zod, Vitest, and AI models through OpenRouter.

## Run it locally

You need Node.js 24 and the project's environment values (ask the team).

```sh
npm install
cp .env.example .env.local   # fill in the values
npm run dev                  # http://localhost:3000
```

Open the app and press **Try with a demo student**, or **Build My Admissions Plan** to enter your own profile.

### AI models

The AI goes through OpenRouter. `AI_MODEL_ADVISOR` and `AI_MODEL_FAST` are tried first. `AI_MODEL_FALLBACK` is an
optional comma-separated list of models tried next, in order, when the first one cannot answer (no credit, rate
limit, outage, timeout or model not available). A wrong request is not sent again to another model. A model that
just had no credit or a rate limit is tried last for the next few minutes (seconds for a rate limit).
`npx tsx --conditions=react-server scripts/ai/eval-advisor.ts` checks the advisor against spec 8.4 tests 9 to 11
(`--model <id>` tests one model, `--fallback <ids>` tests the chain, `--verbose` times each call).

## Useful commands

| Command | What it does |
|---|---|
| `npm run dev` | Start the app with live reload |
| `npm test` | Run the unit tests |
| `npm run typecheck` | Check the TypeScript types |
| `npm run lint` | Check the code style |
| `npm run build` | Build for production |
| `npm run db:verify` | Run the database migrations, a full data load and the security checks in memory |

## Project structure

```text
src/app        pages and API routes
src/components UI, grouped by feature
src/logic      matching, funding and score math (pure code, fully tested)
src/services   database reads
src/content    all interface text
src/config     scope and product settings
supabase/      database migrations
scripts/data/  data import scripts
data/seed/     hand-checked universities
```
