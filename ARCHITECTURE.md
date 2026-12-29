# Architecture note

## What I prioritized

The brief is wide, so I put the time where a shared editor loses trust: **who can see a document, and whether text can disappear**. Access rules, saving and conflicts got the depth. Formatting and layout are kept simple.

## How it fits together

```
Browser (React, Tiptap editor)
   │  JSON over /api/*
Next.js route handlers ── session cookie ── documents.ts (all rules) ── Postgres
```

- **Next.js + TypeScript**: one codebase and one deployment for the interface and the API.
- **Tiptap** for editing. `editor-schema.ts` defines once what a document may contain. The browser editor, the file importer and the server's validation all use it, so imported or hand-made content cannot contain anything the editor does not support, including scripts.
- **Content is stored as structured JSON**, not HTML. Formatting survives exactly, and no stored HTML is ever put on the page.
- **Postgres** with four tables: `users`, `documents`, `shares`, `versions`. Locally the same SQL runs on an embedded Postgres (PGlite), so reviewers need no database.

## Key decisions

**Access is checked in one function.** `authorize()` in `documents.ts` is called before every read and write. A document that is missing and one that is not yours give the same 404, so ids cannot be probed. Viewers get a 403 from the server, not just hidden buttons.

**Conflicts are shown, not hidden.** Each save says which revision it was based on. If someone saved in between, the server answers 409 and the person chooses which text to keep. The other text stays in the history. This is much smaller than real-time merging and never loses text silently.

**Version history was the one extra.** It is what makes the conflict choice safe. Saves by one person within 5 minutes are grouped into one version, so the list shows sittings, not keystrokes.

**Other people's changes arrive by polling** every 5 seconds. It needs no extra service and works on serverless hosting. If you are typing, the page asks before showing newer text.

## What I left out on purpose

| Left out | Why | Next step |
|---|---|---|
| Live cursors and automatic merging | Needs a sync service (such as Yjs) and would have taken most of the time | The largest next step |
| Real accounts | One-click users let reviewers test sharing at once | Email sign-in; `session.ts` is the only file that changes |
| Images, tables, links | Import drops the first two and says so; link text is kept | Links first, then images with file storage |
| Sharing by link, comments | Sharing with named people shows the access model | Comments after live editing |

## Known limits

- Demo accounts are public, so anyone can change the demo data.
- All versions are kept, but the panel lists the latest 50, and each version stores the whole document.
- Closing the tab within a second of typing shows a browser warning; choosing to leave anyway loses that last second.
- `npm audit` reports issues in PostCSS, which Next.js bundles as a build tool. It only processes this project's own CSS here.

## With another 2–4 hours

1. Live editing with Yjs, so conflicts become rare.
2. Links and images.
3. Email sign-in and invitations for people without an account.
