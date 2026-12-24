---
type: code
title: Community
description: Accounts, sessions, likes and comments stored in Postgres
resource:
  - lib/community.ts
  - lib/auth.ts
  - lib/db.ts
  - lib/session.ts
  - lib/social.ts
  - components/usePieceSocial.ts
  - components/Comments.tsx
  - components/AuthDialog.tsx
  - app/api
  - tests/community.test.ts
---
Every rule about who may do what lives in `lib/community.ts`; it is the only module
that runs queries, through the `Db` from `lib/db.ts`.

`lib/auth.ts` hashes passwords with scrypt and session tokens with SHA-256; nothing
is stored in the clear. `lib/session.ts` picks the database (Neon, from
DATABASE_URL) and reads the session cookie.

`lib/social.ts` is the shape the browser and server share, safe for client code.
`usePieceSocial` loads a piece's likes and comments; `Comments` and `AuthDialog`
are the UI. Routes live under `app/api` (auth, me, pieces, comments).

`tests/community.test.ts` runs the rules against an in-memory Postgres.
