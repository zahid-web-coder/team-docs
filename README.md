# Team Docs

A small shared document editor: write rich text, import files, share with view or edit access, and go back to earlier versions.

**Live app:** https://team-docs-psi.vercel.app

## Try it in two minutes

There are no passwords. The sign-in page has three demo users:

| User | What to look at |
|---|---|
| Maya Chen (`maya@example.com`) | Owns "Website relaunch plan", shared with the other two |
| Arjun Rao (`arjun@example.com`) | Can **edit** Maya's plan; owns "Weekly sync notes" |
| Sofia Alvarez (`sofia@example.com`) | Can only **view** Maya's plan |

1. Sign in as Maya in a normal window, and as Arjun in a private window.
2. Open the same document in both and type as Arjun. Maya's page updates within about 5 seconds.
3. As Maya, press **Share** and change Arjun to "Can view". His open page loses the toolbar.
4. Press **History** to look at an older version and restore it.
5. Import a file from [`samples/`](samples).

Everyone who opens the live app shares these accounts, so please do not write anything private there.

## Features

- Create, rename, edit, delete and reopen documents. Changes save by themselves.
- Bold, italic, underline, strikethrough, three heading levels, bulleted and numbered lists, quotes, undo and redo.
- Import **.txt, .md and .docx** files (up to 2 MB) as new documents. Images and tables are left out.
- Share by email as viewer or editor, change it later, or remove access. Owned and shared documents are listed separately.
- If two people edit at once, nobody's text is silently overwritten: the second person chooses which text to keep, and the other one stays in the history.
- Version history with preview and restore.

## Run it locally

Needs Node.js 20 or newer. No database setup: without `DATABASE_URL` the app uses an embedded Postgres stored in `.data/`.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Delete the `.data` folder to start again with fresh demo data.

To use a hosted Postgres, copy `.env.example` to `.env.local` and set `DATABASE_URL` and `SESSION_SECRET`. Tables and demo data are created on first use.

## Tests

```bash
npm test
```

15 tests cover access rules, saving, conflicts, version history, file import and the session cookie. They run against a real in-memory Postgres.

```bash
npm run test:e2e
```

Two browser tests use the installed Google Chrome. They sign in as two people at the same time and go through writing, sharing, a conflict, restoring and removing access, then file import. Set `BASE_URL` to run them against a deployed copy.

## Deploy

Hosted on Vercel with a free Neon Postgres database. A deployment needs `DATABASE_URL` and `SESSION_SECRET`.

More: [architecture note](ARCHITECTURE.md) · [AI workflow note](AI_WORKFLOW.md)
