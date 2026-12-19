# TopTierPrep AI

Hackathon build. The plan is `../TopTierPrep_AI_Hackathon_Spec_v4.0.md` (the source of truth).

Stack (spec 7.1): Next.js 16 (App Router) + TypeScript, Tailwind, Supabase (self-hosted), Zod, OpenAI.

## Folders (spec 7.2)

```text
src/app        pages and API routes
src/config     scope (countries, currencies), product settings
src/lib        Supabase clients
src/logic      matching, funding, costs, dates (pure code, no AI, no database)
supabase/      database migrations (shared data, private data, staging)
scripts/data/  data import scripts
data/seed/     hand-checked universities (edit here, spec 5.4)
```

Big raw files and generated data live outside the repo, in `../data/`.

## Run locally

```sh
npm install
cp .env.example .env.local        # then fill in the values (ask the team)
npm run dev                       # http://localhost:3000
```

The database runs on the server `ttp_old` (self-hosted Supabase in `/opt/toptierprep/supabase`).
All its ports listen on 127.0.0.1 only. From your PC, open an SSH tunnel first:

```sh
ssh -N -L 8100:127.0.0.1:8100 -L 54322:127.0.0.1:54322 ttp_old
```

Then in `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL=http://localhost:8100` (until the HTTPS subdomain is ready)
- `DATABASE_URL=postgresql://postgres.toptierprep:<POSTGRES_PASSWORD>@127.0.0.1:54322/postgres`

Supabase Studio (dashboard): http://localhost:8100 through the same tunnel. The login is in the server's `.env` (DASHBOARD_USERNAME / DASHBOARD_PASSWORD).

## Data

| Command | What it does |
|---|---|
| `npm run data:scorecard` | US universities from College Scorecard (official, US Department of Education). Needs the two CSV files in `../data/raw/` from https://collegescorecard.ed.gov/data/ |
| `npm run data:checked` | The hand-checked universities from `data/seed/checked-universities.ts` |
| `npm run data:oneprep` | The OnePrep copy (`../universities.json`) into private staging rows. Hints only, never public facts |
| `npm run data:rates` | Today's official exchange rates (central banks of UZ, KZ, KG, TJ; ECB; official pegs). Run once a day |
| `npm run data:report` | `../data/reports/data-gaps.md`: what is loaded, and what could not be loaded and why |
| `npm run data:all` | All of the above |
| `npm run db:verify` | Runs the migrations, the full data load and the security checks in PGlite (no server needed) |
| `npm run db:load` | Loads everything into the real database (needs `DATABASE_URL`) |

Rules for the data (spec F4, 5.4): every fact has a source, a year and a check date. Only `data_tier = 'checked'`
universities are used by Matches, FutureProof, Next Best Move and the advisor. College Scorecard universities are
shown in the Explorer only, labelled "Last cycle".
