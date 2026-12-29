# AI workflow note

## Tools

**Claude Code** (Claude Opus) for the whole build: planning, code, tests, deployment and first drafts of these notes. Claude Code wrote nearly all of the code. The app itself does not use AI.

## Where it saved the most time

- Going from the brief to a working app: database rules, API, editor, import and styling, written in one pass and then corrected through tests.
- Browser tests that act as two people at once. By hand, the conflict and access-removal cases are slow to repeat.
- Setting up hosting and the database from the command line.

## Decisions

I started from the smallest version that would show real access logic, and chose view and edit roles over edit-only sharing. For sign-in and the extra feature, the AI recommended one-click demo users and version history over password sign-up and Markdown export, and I went with both. They fit the timebox and make sharing easy to review.

## AI output that was changed or rejected

| First version | Problem | What replaced it |
|---|---|---|
| Pages read documents from the database while rendering | In development mode, React copied the whole embedded database into its debug data and the server ran out of memory. A reviewer running the project locally would have hit this | Pages only check the session; documents load through the API |
| Installed the newest TypeScript | The build failed: this Next.js version could not use it | Pinned TypeScript 5 |
| Editor area had no text-box role | The browser test could not find it, and a screen reader would not announce it properly | Added the correct role and label |
| Test compared saved documents as raw text | Failed although the content was right, because Postgres reorders JSON keys | Compares the structure instead |
| Every new server instance checked and created the tables | On the live site this could block other people's saves. A repeated browser test caught a save that hung | The check runs only when tables are missing, and database calls have time limits |
| Two saves waiting for the same request | The second could report "saved" too early | Each one now waits until nothing is in flight |

Letting the last save win was also ruled out, because it silently deletes a colleague's text.

## How it was verified

- **Rules:** 15 automated tests on a real Postgres engine: access for owner, editor, viewer and stranger, conflicts, history, bad files and a forged session cookie.
- **Whole flows:** 2 browser tests with separate signed-in users, run locally and against the live site.
- **Load:** 35 saves on a fresh deployment while 25 clients opened and cancelled requests: no errors, slowest save 1.4 seconds.
- **Interface:** checked in the browser and with screenshots at desktop and narrow widths.
- **Types and build:** strict TypeScript and a production build before each deployment.
