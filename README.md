# Askhole

Trains people to ask better questions. See `BUILD_SPEC.md` for decisions, conventions and phases.

## Status

Phase 1 done: schema, case file format, case loader, case read API. Two cases (`delhidip`, `mondaybus`) are loaded and validated.

## Setup

Requires Node 22.12 or newer (`nvm use` reads `.nvmrc`).

1. Use the Supabase project `askhole`. Copy its Postgres connection string (Session pooler) into `DATABASE_URL`.
2. Copy `.env.example` to `.env` and fill in `DATABASE_URL`.
3. Install and migrate:

   ```
   npm install
   psql "$DATABASE_URL" -f db/migrations/001_init.sql
   npm run load:cases
   ```

4. Run the API: `npm run dev -w apps/api`, then open `http://localhost:4000/cases`.

## Checks

```
npm run typecheck
npm test
```

## Adding a case

Add a JSON file to `cases/` following the existing ones, then run `npm run load:cases`. The loader refuses a case with duplicate fact ids, no key fact, fewer than 3 phrasings per fact, or not exactly 3 hints.
