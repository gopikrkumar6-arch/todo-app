# Todo

A todo app with projects, tags, subtasks, repeating tasks, a Kanban board and user accounts.

Built with Next.js, React, TypeScript, Tailwind CSS, TanStack Query, Drizzle ORM (SQLite/Turso) and Better Auth.

## Run it locally

Needs Node.js 22 or newer.

```bash
npm install
npm run db:migrate
npm run dev
```

Open http://localhost:3000 and create an account. No settings are needed for development. Password reset links are printed in the terminal.

Shortcuts: `n` adds a task, `/` searches.

## Checks

```bash
npm run lint
npm run typecheck
npm test
npx playwright install chromium   # once
npm run build && npm run test:e2e
```

## Settings

See `.env.example`. Production needs `BETTER_AUTH_SECRET` (32+ characters) and `BETTER_AUTH_URL` (the public address), and won't start without them.

Set `SMTP_URL` and `EMAIL_FROM` before opening the app to other people. Without them, new accounts are not asked to confirm their email and forgotten passwords can't be reset.

## Deploy

**Docker (one server).** Put `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` in `.env`, then run `docker compose up -d --build`. Data is kept in the `todo-data` volume, so back it up. Put an HTTPS proxy such as Caddy in front, and make sure it sets `X-Forwarded-For`, which sign-in rate limits rely on.

**Render.** Create a Blueprint from `render.yaml`. It generates `BETTER_AUTH_SECRET`, enables a persistent SQLite disk, and uses Render's `RENDER_EXTERNAL_URL` for `BETTER_AUTH_URL`.

**Vercel.** Create a [Turso](https://turso.tech) database, then set `DATABASE_URL`, `DATABASE_AUTH_TOKEN`, `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` in the project settings. Each deployment applies pending migrations, so give preview deployments their own database. A local SQLite file does not work on Vercel.

`GET /api/health` returns 200 when the app can reach its database.

## Changing the database

Edit `src/server/schema.ts`, run `npm run db:generate`, review the SQL in `drizzle/`, then run `npm run db:migrate`.

## Good to know

- Deleted tasks are kept for 30 days and then erased the next time you delete something. Undo is offered right after deleting.
- Completing a repeating task creates the next one. Reopening the completed task does not remove it.
