# Askhole: instructions for Claude

Read `BUILD_SPEC.md` first. It holds every product decision, the code conventions and the phase plan.

## Current status

- Phase 1 is done and verified end to end on the owner's machine: schema on Supabase, case loader, `GET /cases` and `GET /cases/:caseId`.
- Phase 2 is built: the 4 tier classifier passes the 90% eval on both cases. Fact descriptions are shown only to the model, so they must name what each fact covers in plain words (see the Monday bus market fact).
- Phase 3 is built: the session API in `apps/api/src/modules/session` (start, ask, hint, flag, conclude, give up, debrief). Migrations `init` and `close_answers` are applied on Supabase. Asking is capped at 25 counted questions and 60 messages per case, the session routes are rate limited per IP, and a conclusion is only solved when the model agrees. Writes that depend on earlier questions run in `this.transaction()` after `lockSessionDbById`, and model calls stay outside it.
- Phase 4 is built: the Next.js frontend in `apps/web`, ported from `docs/prototype.html`. `apps/web/src/lib/api.ts` is the only place that calls the API and holds all error copy. Play in progress lives in localStorage (`lib/storage.ts`) because the API has no route to fetch it. The API allows browsers from `WEB_ORIGIN` only. `npm run dev` runs both.
- Cases: 11 statement cases (everyday claims to question) and 4 mysteries are published; 5 older mysteries and the client deck statement are kept with `published: false`. Each case file has a `kind` (see BUILD_SPEC.md, Content). Both apps are deployed on Vercel (`askhole-api`, `askhole`), Mumbai region, and deploy on every push to `main`.
- Statement cases are scored on the good questions found (see BUILD_SPEC.md, Scoring and Content); mysteries keep the par model.
- Next: Phase 5, accounts, daily case, streaks and progress, in the playful social direction on the design canvas.

## Environment

- Node 22.12 or newer (`.nvmrc`). Monorepo with npm workspaces; the API lives in `apps/api`.
- Database: Supabase project `askhole`, id `kleefkillwxzqruruxlz`, region ap-south-1. Migrations `init`, `close_answers`, `case_kind`, `hints_shown`, `good_questions` and `case_lesson` are applied. RLS is on for every table with no policies on purpose: only our server connects, as the `postgres` role through the Session pooler.
- `.env` sits at the repo root and is loaded by the npm scripts with `--env-file-if-exists`. Never commit it and never ask for its values.
- LLM: Anthropic Claude behind an adapter (`ANTHROPIC_API_KEY`). Hosting: Vercel (not set up yet).

## Rules that matter most

- Code style: class inheritance `Controller extends Service extends Helper extends Db`, one file per layer, one query per DB method via `this.format()` then `this.query()`, object params, names like `fetchCaseDbById`, interfaces `IXxxReqObj`, enums `XxxTypes`.
- AI never writes fact text. The classifier returns `{ state, factId }` only, never sees the hidden cause, and key facts always need model confirmation.
- No dashes as punctuation in user facing copy.
- Run `npm run typecheck` and `npm test` before every commit. Keep migrations in `db/migrations` identical to what is applied on Supabase.
- When a schema change is needed, add a new numbered migration file; never edit an applied one.
