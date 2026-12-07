# Database setup

Supabase Postgres is the only data store. SQL migrations in `supabase/migrations/` are the source of truth (schema, RLS, storage buckets, rate limits, pg_cron jobs). The Drizzle schema in `src/server/db/` is pulled from the database, never edited by hand.

## Local

Needs Docker and the Supabase CLI (the repo uses 2.116, via `npx supabase`). The local stack runs on ports **5542x**.

```sh
npx supabase start            # API http://127.0.0.1:55421, Postgres 127.0.0.1:55422
npx supabase status -o env    # keys for .env.local (see below)
npx supabase db reset         # re-apply every migration + supabase/seed.sql. Wipes local data, including admin logins
npm run db:test               # pgTAP RLS suite (supabase/tests)
npm run test:integration      # data-layer tests against the local stack
```

`.env.local` (copy `.env.example`):

| Variable | From `supabase status -o env` |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | `API_URL` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `PUBLISHABLE_KEY` |
| `SUPABASE_SECRET_KEY` | `SECRET_KEY` |
| `DATABASE_URL` | `DB_URL` |

Then create logins with `npm run admin:create` (see `ADMIN_SETUP.md`).

## Changing the schema

1. `npx supabase migration new <name>` and write the SQL (with RLS for any new table: the pgTAP suite checks every table has it).
2. `npx supabase db reset` locally, then `npm run db:pull` to refresh the Drizzle schema (`scripts/fix-drizzle-pull.mjs` fixes known drizzle-kit output bugs).
3. Add pgTAP checks for new policies, run `npm run db:test`.
4. Sample data: `npm run db:seed:gen` regenerates `supabase/seed.sql` from the Phase 1 mock data. Never run the seed on production.

## Production (hosted Supabase)

1. Create the project (EU region closest to Tunisia, e.g. Frankfurt). Pro plan plus the **Point-in-Time Recovery** add-on (Dashboard → Database → Backups).
2. Link and push the migrations (no seed):
   ```sh
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
3. Check that `pg_cron` jobs exist: `select jobname, schedule from cron.job;` (rate-limit purge).
4. Auth: turn off public sign-ups and create the first owner (`ADMIN_SETUP.md`).
5. Connection string for the app: use the **transaction pooler** URL (port 6543) as `DATABASE_URL`. The app already sets `prepare: false`.
6. Run the security and performance advisors (Dashboard → Advisors). Expected: only `multiple_permissive_policies` (public + admin read policies).
7. Check the anonymous key cannot read orders: `curl "$URL/rest/v1/orders" -H "apikey: $PUBLISHABLE_KEY"` must answer 401/permission denied.

Restore drill (before launch): restore a PITR point into a new project and check an order and the stock ledger match.
