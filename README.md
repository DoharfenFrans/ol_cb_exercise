# Exercise: Coderbyte Prep Lab

An offline study and mock-assessment web app for a two-day Support Engineer (Coderbyte) preparation sprint. Built from `EXERCISE_AGENT.md`.

**Zero dependencies.** It needs only Node.js 18 or newer (for the tiny local server and the scripts). There is nothing to `npm install`.

## Run it

```bash
cd cobacoba
node server.js          # or: npm start
```

Open http://127.0.0.1:5173/. Use another port with `node server.js 8080` or `PORT=8080 node server.js`.

You can also open it with any static file server pointed at the project folder. Browsers block ES modules on `file://`, so double-clicking `index.html` will not work. Use the server, or build a single bundle (below).

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Serves `dist/` if it exists, otherwise the source. `SERVE_SRC=1` forces source. |
| `npm run lint` | Syntax check of every file, import resolution, and project rules (no `eval`, no network calls in browser code, no `console.log`). |
| `npm run typecheck` | Validates all content against the data model: schemas, options and explanations, at least 3 challenges per module with all three levels, mock structure (12 MCQ with at least 4 multi-select, B/C/D, 3 written, 1 spoken), score weights, plan blocks, required reference links, no placeholder text. |
| `npm test` | Unit and integration tests (see below). |
| `npm run build` | Bundles everything into `dist/` (`index.html`, one JS file, one CSS file) without any tooling. |
| `npm run check` | lint, typecheck, test, build in sequence. |

(`npm` is optional. Each script is a plain `node scripts/<name>.js` or `node --test tests/`.)

## What is in it

- **Dashboard:** two-day plan with checklists, overall progress, weak areas, recent scores, continue-learning button, study-time tracking (active time only, not enforced).
- **Day 1 / Day 2 modules:** Infrastructure, Linux, Bash, SQL/T-SQL, Kubernetes, Incident investigation, Written communication, Spoken explanation. Each has objectives, concise notes with expandable deeper notes, commands with explanations (copy buttons, syntax highlighting), a reasoning checklist, at least 3 challenges (foundational, practical, advanced), progressive hints, reference links, "mark understood" with confidence and "revisit".
- **Practice Arena:** filters by topic, difficulty, type and status; "retry incorrect"; bookmarks; Day 1 and Day 2 drills with a 45-minute timer; flash review.
- **Final Mock Assessment:** 105 minutes, sections A to F exactly as specified (12 MCQ with 4+ multi-select, Bash, T-SQL, Kubernetes, 3 written incident questions, 1 spoken). Weights 24/18/18/18/18/4. Section navigation, flag for review, unanswered tracking, autosave, no hints or solutions during the mock, submit early or auto-submit at zero.
- **Results & Answer Key:** total and section scores, criterion-level rubric results with evidence, time used, unanswered items, weak-area recommendations, full answer key with per-option explanations, reference solutions, grader test cases, "review incorrect only". Practice challenges get the same corrector right after submission.
- **Beginner-friendly lessons:** every lesson opens with a plain-language "New to this? Start here" box (everyday analogy and what to remember) and a table of terms in plain words. The full technical notes follow unchanged, so the depth is the same. A searchable **Glossary** collects all terms with links back to the lessons.
- **Answer Templates:** cheat sheet for written "diagnose and follow-up" questions: a 7-point answer framework, an issue map (52 issues across 6 topics: issue, first evidence, meaning, next check, safe action, what not to do, terms to use), look-alike groups with the one clue that separates them, message examples for other teams (DBA, developers, platform, vendor, managers, next shift), three full sample answers with reasons, reusable phrases and technical terms. Short Indonesian notes help revision. Sample answers use different facts from the mock, so mock answers stay hidden.
- **Indonesian lessons (EN · ID button in the top bar):** lesson notes, plain-language boxes, term tables, objectives, checklists, command explanations, the glossary and the command dictionary summaries can be read in natural Indonesian (rewritten, not machine-translated). Questions, challenges, hints, answer keys, the mock exam, code and command options always stay in English, as in the real assessment. Code blocks are inserted from the English lesson, so they cannot differ. The choice is saved with your progress.
- **Command Dictionary:** 65 important commands (Linux, text tools, network, Bash syntax, kubectl, SQL Server DMVs and T-SQL) with every option explained, examples, a safety label (read-only, changes state, destructive) and a search over names, options and purposes.
- **Reference Library:** all official links from the brief (open in a new tab) and offline cheat sheets.
- **Settings & Data:** theme (dark, light, system), export and import of progress as JSON, reset with confirmation, bookmarks and notes overview.

## Timer behaviour

`startedAt` and `deadlineAt` are stored as epoch milliseconds. Remaining time is always `max(0, deadlineAt - Date.now())`, so refreshing, closing the app or switching tabs never pauses it. The clock re-syncs when the tab becomes visible. Only one active mock can exist. If the deadline passes while the app is closed, the mock is auto-submitted and locked on next load, with the deadline as the recorded end time.

## Scoring

- MCQ single select: all or nothing. Multi-select: `(correct chosen − wrong chosen) ÷ correct options`, minimum 0. The policy is shown in the correction.
- Code and written answers: transparent criteria that match equivalent patterns (not exact wording or formatting). Comments are ignored in code. Blank answers score 0. Very short text answers are capped at 50%.
- Ordering: share of step pairs in the right relative order.
- Written answers: short, structured answers score best. Each written part has a soft word range, and an answer far over the upper limit loses 10%.
- Spoken: your own self-review against 5 criteria, counted only if the transcript has at least 40 words.
- Each hint used lowers the attempt score by 10% (max 20%). It is shown in the score breakdown and never blocks completion.
- Bands: 85-100 strong readiness, 70-84 reasonable foundation, 55-69 significant gaps, below 55 return to lessons.

## Independent-work practice

The real platform records pasting, tab changes and AI usage. The mock warns about this and counts tab switches and paste events for training. The counts appear in the results as a log and never change the score.

## Limits (please read)

- **Nothing is executed.** There is no Bash, SQL Server or Kubernetes. Code answers are checked by pattern rubrics, so an unusual but correct answer can lose points and a wrong one can earn some. Treat scores as estimates. They do not predict the employer's result.
- The reference Bash scripts are verified against a real Bash in `tests/bash-reference.test.js`, including the mock's test cases T1 to T9. The T-SQL reference is not run against SQL Server. T-SQL-specific syntax is assessed conceptually.
- Spoken practice is a typed transcript plus self-review. No audio is recorded, analysed or uploaded, and delivery is not evaluated.
- The real assessment needs a computer and a webcam or microphone. The mock shows this warning before you start.
- Data lives in this browser's `localStorage` only. Clearing site data deletes it. Export regularly. In private browsing, storage may not persist, and Settings tells you.
- All scenarios, logs, schemas and names are fictional. No real credentials or destructive commands are used.
- Not browser-tested in a real browser in the build environment. The UI was verified with a Node DOM shim (all routes render, practice, mock, timer, auto-submit, export/import flows), so please report any visual issue.

## Tests

`node --test tests/` covers: scoring (MCQ, multi-select partial credit, ordering, rubric matching, hints, bands, spoken); answer validation; timer (deadline maths, refresh persistence, second-mock prevention, expiry on load, early submit, autosave); progress persistence (round-trip, export/import, corrupt data, storage failure, reset); content integrity (every reference answer scores full marks, every blank scores zero, every MCQ key is consistent); the Markdown renderer's escaping; real-Bash validation of the reference scripts; and an end-to-end UI flow with a DOM shim.

## Project layout

```
index.html            app shell
server.js             zero-dependency static server (binds to 127.0.0.1)
src/styles.css        theme, responsive layout
src/js/               engine (scoring, timer, store, mock), views, UI widgets
src/js/content/       all lessons, questions, mock, plan, references
scripts/              lint, validate (typecheck), build
tests/                node:test suites
```

## Reset or back up progress

Settings & Data: **Export progress (JSON)** downloads a backup, **Import** restores it (after confirmation), **Reset all progress** deletes everything (after confirmation).
