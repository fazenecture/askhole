# Askhole build spec

The single source of truth for building Askhole. Every build session starts by reading this file.

## What Askhole is

A web app that trains people to ask better questions. Most cases are statements from everyday life ("The offer is 12 LPA CTC", "Flat 70% off"): the player questions what someone told them, collects facts, checks their hunches, then says what the real picture is. Some cases are mysteries ("Orders in Delhi dropped 18%") where the player finds the cause. The debrief shows the shape of their thinking and what to work on.

Reference prototype: the "Askhole prototype" artifact on claude.ai (single HTML file). The case content lives in the "Question Drill case bank" doc.

## Decisions (locked)

| Area | Choice |
| --- | --- |
| Frontend | Next.js (App Router), mobile friendly web app, installable to home screen |
| Backend | Node.js + TypeScript API (Express), in `apps/api` |
| Database | Supabase Postgres (project in ap-south-1, Mumbai) with the `vector` extension. RLS on for every table, no public policies; only our server connects |
| LLM | Anthropic Claude, small fast model, behind an adapter so the provider can change |
| Hosting | Vercel for web and API, managed Postgres |
| Launch | Private beta of 20 to 30 people before any public launch |

## Code conventions (must follow)

- Class based layers, each in its own file: `controller -> service -> helper -> db`.
  - Controller: only req/res. Validates input shape, calls the service, sends the response.
  - Service: business logic.
  - Helper: reusable pure methods.
  - DB: one query per method, always `db.format()` then `db.query()`.
- All function params are a single object.
- Naming: `fetchCaseController`, `fetchCaseService`, `fetchCaseDbById`.
- Interfaces: `ICaseReqObj`, `ICaseRow`. Enums: `AnswerStateTypes`, `CaseCategoryTypes`.
- No dashes used as punctuation in any user facing copy.

## Core rule for AI

AI understands and judges. It never writes facts.

- The classifier returns `{ state, factId }`. The server shows the pre written fact text for that id.
- The classifier never sees the hidden cause. Only the grader does.
- Facts marked `isKey` always need model confirmation, even after a confident embedding match.

## Question classifier (4 tiers, cheapest first)

1. Rules: too broad (very short or vague), guess phrasing, repeat of a revealed fact. Free.
2. Shared cache: normalised question text per case. Free after the first time.
3. Embedding match against each fact's sample phrasings, using a small open embedding model run on our side. Answer directly above a high confidence threshold, except key facts.
4. Small LLM with a short prompt (fact ids plus one line descriptions), tiny JSON output, prompt caching.

Every tier 4 result is saved as a new phrasing, so cost falls over time.

Answer states: `useful`, `noLead`, `tooBroad`, `guess`, `cantCheck`, `repeat`. Only `useful` and `noLead` count as questions. Guesses are saved as hunches.

## Grading conclusions

Keyword rubric first (`solve` groups, `partial` groups). The rubric may decide `close` on its own, but never `solved`: a keyword solve always goes to the model, and only the model's `solved` ends the case (otherwise a list of keywords would solve it). LLM is also asked when the rubric doesn't match. Results: `solved`, `close`, `wrong`. Wrong costs 15 points. Close costs 5 points: enough that players can't probe for the answer by submitting half theories for free, small enough that the encouraging "Close" message still feels like progress.

## Scoring (plain code, never AI)

Mysteries: `score = 100 - 6 x questionsOverPar - 15 x wrongAnswers - 5 x closeAnswers - 3 x guesses - 5 x hints + 5 x hunchesChecked`, clamped 0 to 100. Giving up scores 0. Flags never change the score.

Statements: the goal is asking the questions that matter. `score = round(70 x goodFound / goodTotal) + 30 - 10 x wrongAnswers - 5 x closeAnswers - 5 x hints - 2 x guesses`, clamped 0 to 100. A good question is a lead fact; each counts once. Fair questions outside the set (non lead facts, "can't check") cost nothing and get a neutral reply. There is no par for statements.

## V1 feature list

- Case library and daily case (`Askhole #N`)
- Case screen: facts, hunches, question list with branching, not counted log, coaching toggle
- Hint ladder (3 hints, 5 points each). Each hint names the fact it points at (`{ text, factId }`); a hint whose fact the player already found is skipped, and if every hint left is covered, nothing is charged
- "That's not fair" flag on every answer, with a review queue. A flag does not change the score or uncount the question (otherwise players flag every answer they dislike and flags stop meaning anything). The confirmation copy is "Thanks. We'll review this answer." Upheld flags are fixed in the case (descriptions, phrasings) for future players.
- Write conclusion, give up, leave case
- Debrief: stats, share card (spoiler free squares), how others did (hidden until 50 solves), shape of thinking map, your path, work on next, strong path
- Progress: question habits, questions to solve trend, solved by type
- Accounts: first case playable anonymously, then email OTP or Google

## Out of scope for V1

AI suggested questions, user written cases, live multiplayer, voice, native apps.

## Production basics

- Rate limits on AI endpoints (built: per IP, in memory per instance; add a shared store or Vercel Firewall rule before public launch), max 25 counted questions and 60 messages per case (built), daily free case cap
- Error tracking, AI spend alert, flag review queue
- Privacy policy, store only email and play history (India DPDP Act)
- Analytics: completion rate, give up rate, day 1 and day 7 return

## Phases

| Phase | Scope | Done when |
| --- | --- | --- |
| 1 | Repo, schema, case JSON format, case loader, case read API | Cases load from DB and `GET /cases` works |
| 2 | Classifier tiers 1 to 4 plus test set | 90% or better on each case's test questions |
| 3 | Session API: ask, hint, flag, conclude, give up | A full case plays through the API |
| 4 | Next.js frontend ported from the prototype | Prototype flow works against the API |
| 5 | Accounts, daily case, streaks, progress, share card | Play today, come back tomorrow |
| 6 | Production basics above | Checklist done |
| 7 | Private beta | Real usage and flag data |

## Content

At least 30 reviewed cases before beta. Each case is a JSON file in `cases/`, validated by `scripts/loadCases.ts`. Every case needs a test set of about 50 questions with expected states.

Each case has a `kind`:
- `statement` (the main mode): something a boss, salesperson, landlord, ad or friend says. `observation` holds who said it and their exact words, `hiddenCause` holds the real picture with its main catch first. Two or three cases in every ten must be statements that hold up, or hold up only on a condition, so players learn to question rather than to dismiss.
- `mystery`: something odd happens and the player finds why. We keep only the strongest few live.

In a statement case every lead fact is one of the good questions that define the case, and carries `goodQuestion` (the question a sharp person would ask) and `why` (one line on why it matters). The debrief lists them all, missed ones first, with the player's own wording for those they found. Aim for 4 to 8 per case.

Every statement case also states its point: `trap` (what the claim gets you to believe) and `rule` (a reusable rule, such as "When someone says X% less, ask: less than what?"). The debrief opens with them. A case must pass three tests before it ships: the claim sounds true, the catch is not obvious and changes the decision, and the rule works far beyond the case. The client deck case failed the last two and is unpublished.

The classifier and grader prompts change their framing by kind. The web app labels a statement "What they said" and asks "What's the real picture?" at the end.
