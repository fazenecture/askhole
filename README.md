# Askhole

Trains people to ask better questions. See `BUILD_SPEC.md` for decisions, conventions and phases.

## Status

Phase 1 done: schema, case file format, case loader, case read API. Two cases (`delhidip`, `mondaybus`) are loaded and validated.

Phase 2 built: the 4 tier question classifier in `apps/api/src/modules/classifier`, with a test set per case in `cases/tests`.

Phase 3 built: the session API in `apps/api/src/modules/session`. A full case plays through it.

## Setup

Requires Node 22.12 or newer (`nvm use` reads `.nvmrc`).

1. Use the Supabase project `askhole`. Copy its Postgres connection string (Session pooler) into `DATABASE_URL`.
2. Copy `.env.example` to `.env` and fill in `DATABASE_URL` and `ANTHROPIC_API_KEY`.
3. Install and migrate:

   ```
   npm install
   psql "$DATABASE_URL" -f db/migrations/001_init.sql
   psql "$DATABASE_URL" -f db/migrations/002_close_answers.sql
   npm run load:cases
   ```

4. Run the API: `npm run dev -w apps/api`, then open `http://localhost:4000/cases`.

## Checks

```
npm run typecheck
npm test
npm run eval:classifier
```

`eval:classifier` reports accuracy per tier on `cases/tests`. It makes real Claude calls (well under a cent per run), keeps storage in memory and never touches the database. It exits with an error if any case is under 90%.

To try one question locally: `POST /cases/:caseId/classify` with `{ "question": "...", "revealedFactIds": [] }`. The route is off when `NODE_ENV` is `production`.

## Session API

| Request | Body | What it does |
| --- | --- | --- |
| `POST /cases/:caseId/sessions` | `userId?`, `coachingOn?` | Starts a case. Creates an anonymous player unless you send a `userId` from an earlier start |
| `POST /sessions/:sessionId/questions` | `question`, `parentNo?` | Asks a question. `parentNo` is the counted question it branches from |
| `POST /sessions/:sessionId/questions/:seq/flag` | none | Flags an answer as not fair, for review. Never changes the score |
| `POST /sessions/:sessionId/hints` | none | Takes the next hint |
| `POST /sessions/:sessionId/conclusions` | `conclusion` | Grades an answer: `solved`, `close` (costs 5 points) or `wrong` (costs 15) |
| `POST /sessions/:sessionId/give-up` | none | Ends the case with a score of 0 |
| `GET /sessions/:sessionId/debrief` | none | Cause, stats, path and feedback. Only once the case is over |

Errors come back as `{ "error": "..." }`: 400 for bad input, 404 for something missing, 409 when the case is already over (or, for a debrief, not over yet), 503 when the model is unavailable. Nothing is counted on a 503.

## Adding a case

Add a JSON file to `cases/` following the existing ones and a test set of about 50 questions to `cases/tests/`, then run `npm run load:cases`. The first load downloads a small embedding model. Reloading a case keeps phrasings learned from players and clears its answer cache. The loader refuses a case with duplicate fact ids, no key fact, fewer than 3 phrasings per fact, or not exactly 3 hints.
