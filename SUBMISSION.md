# Submission: Team Docs

**Candidate:** Mohammed Zahid · mohammedzahid2217@gmail.com
**Role:** Full Stack Product Engineer

- **Live app:** https://team-docs-psi.vercel.app
- **Source on GitHub:** https://github.com/zahid-web-coder/team-docs
- **Walkthrough video (3 minutes):** https://drive.google.com/file/d/1p95roCyNDHRP7QGgSveICzG6KdY-BUp7/view

## Test accounts

No passwords. Pick a user on the sign-in page: **Maya Chen** (owner), **Arjun Rao** (can edit), **Sofia Alvarez** (view only). To see both sides of sharing, open a second user in a private window.

## What is included

| File | What it is |
|---|---|
| `team-docs-source.zip` | Full source code, tests and sample files |
| `README.md` | Features, local setup, tests, deployment |
| `ARCHITECTURE.md` | What I prioritized, key decisions, what I left out |
| `AI_WORKFLOW.md` | AI tools used, what was changed or rejected, how it was verified |
| `VIDEO_URL.txt` | Link to the walkthrough video |
| `Team-Docs-walkthrough.mp4` | The video itself |
| `screenshots.pdf` | Sign-in, documents, editor, sharing, history, view-only |

Inside the zip, `samples/` has a .docx, .md and .txt file to try the import with.

## Status

**Working end to end:** create, rename, edit, delete and reopen documents; rich text; import of .txt, .md and .docx; sharing as viewer or editor; saved data; conflict handling; version history with restore; 15 automated tests and 2 browser tests.

**Partial:** other people's changes appear within about 5 seconds instead of live, and import leaves out images and tables.

**Next, with another 2–4 hours:** live editing with Yjs, links and images, then email sign-in.
