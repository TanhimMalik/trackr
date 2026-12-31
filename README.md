# Callback

[![CI](https://github.com/TanhimMalik/trackr/actions/workflows/ci.yml/badge.svg)](https://github.com/TanhimMalik/trackr/actions/workflows/ci.yml)

Callback is an automatic job application tracker. Connect your browser and inbox once, and your job search organizes itself: applications are captured when you submit them, recruiting emails are classified and matched to the right application, and statuses update with a full, explainable history. Upload a resume and each job is scored for how well it fits, with the posting's own words behind every point. Name the versions of your resume you send, and Callback compares how many replies each one gets.

**Live demo:** [trycallback.vercel.app/demo](https://trycallback.vercel.app/demo) opens a private workspace with sample data. No sign-up needed.

[Architecture](docs/architecture.md) explains how it works.

## Tech stack

- **Web:** Next.js (App Router), React, TypeScript, Tailwind CSS
- **Data:** PostgreSQL (Supabase) with Drizzle ORM
- **Auth:** Supabase Auth
- **Integrations:** Chrome extension (Manifest V3, esbuild), Gmail API, Claude API (Haiku 5.5), Resend
- **Hosting:** Vercel (with Vercel Schedules), Supabase
- **Tooling:** pnpm workspaces, ESLint, Prettier, Vitest with PGlite, Playwright with axe

## Repository layout

```
apps/
  web/          Next.js application (UI, server actions, API routes, services)
  extension/    Chrome extension (Manifest V3) that records applications as you submit them
packages/
  domain/       Shared, framework-free domain logic: statuses, events, matching, fit scoring, schemas
docs/           Architecture
```

## Getting started

### Prerequisites

- Node.js 24 (see `.nvmrc`)
- pnpm, via Corepack: `corepack enable pnpm`
- A [Supabase](https://supabase.com) project (the free tier is enough) for Postgres and authentication

### Supabase

1. Create a project. Under **Security**, turn off **Enable Data API**, because Callback reads and writes data only through its own server, and turn on **Enable automatic RLS**.
2. Under **Authentication → URL Configuration**, set the site URL to `http://localhost:3000` and add `http://localhost:3000/auth/callback**` to the redirect URLs (the wildcard allows the `?next=` destination).
3. Under **Authentication → Sign In / Providers**, keep email sign-ups enabled. Turning off **Confirm email** is convenient during development.
4. On the same page, turn on **Allow anonymous sign-ins**. The "Try the demo" button uses them to open a private workspace without an account.

### Setup

```bash
pnpm install
cp apps/web/.env.example apps/web/.env.local   # then fill in the values
pnpm db:migrate
pnpm dev
```

The app runs at http://localhost:3000. The landing page there has **Try the live demo**, and http://localhost:3000/demo opens a demo directly. After signing up, you can also fill your own account with realistic demo data:

```bash
pnpm db:seed --email you@example.com
```

| Variable                               | Where to find it                                                            |
| -------------------------------------- | --------------------------------------------------------------------------- |
| `NEXT_PUBLIC_APP_URL`                  | `http://localhost:3000` locally                                             |
| `NEXT_PUBLIC_SUPABASE_URL`             | Project Settings → API                                                      |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Project Settings → API keys (publishable key)                               |
| `DATABASE_URL`                         | Project Settings → Database → Connection string (session pooler, port 5432) |

## Browser extension

The extension adds applications as you submit them on Greenhouse, Lever and Ashby, can track or save a job from any page through its popup, and can triage every job posting open in a window: score them against your resume, save the best, and close the rest.

```bash
pnpm --filter @trackr/extension build
```

Then open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and select `apps/extension/dist`. Open the extension's popup and choose **Connect account**. Use `pnpm --filter @trackr/extension dev` to build against a local server on port 3000 instead.

## Connecting Gmail

Gmail is optional: without credentials, Integrations shows it as not set up. To enable it:

1. In [Google Cloud Console](https://console.cloud.google.com/), create a project, then enable the **Gmail API** (APIs & Services → Library). Without it, connecting succeeds but every Gmail request fails with `accessNotConfigured`.
2. Configure the **OAuth consent screen** (Google Auth Platform): External, app name and support email. While the app is in testing, only accounts added under **Audience → Test users** can connect (others get `403 access_denied`), and access ends every 7 days. To lift both, add your deployment's home page and privacy policy (`/privacy`) under **Branding**, then choose **Audience → Publish app**.
3. Under **Data access**, add the scopes `openid`, `email` and `https://www.googleapis.com/auth/gmail.readonly`.
4. Create an **OAuth client ID** (Credentials → Create credentials) of type **Web application**, with these authorized redirect URIs:
   - `http://localhost:3000/api/integrations/gmail/callback`
   - `https://<your-deployment>/api/integrations/gmail/callback`
5. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` and `TOKEN_ENCRYPTION_KEY` (`openssl rand -base64 32`) in `apps/web/.env.local` and in the deployment's environment variables.

To sync every hour without pressing **Sync now**, set `CRON_SECRET` (`openssl rand -hex 32`) in the deployment's environment variables. `apps/web/vercel.json` calls `/api/cron/gmail-sync` hourly through Vercel Schedules, which is in beta and included in the free plan. Each run reads new mail for every connected account, least recently synced first, within the function's time limit.

To get an email before an assessment is due, also set `RESEND_API_KEY` (Resend → API Keys, with sending access only) and `REMINDER_EMAIL`. They go out after the hourly sync: a day ahead, and again three hours ahead when the exact time is known. Without a verified domain, Resend only writes to its own account's address, so `REMINDER_EMAIL` is that address and only the Callback account using it gets reminders.

Optionally, set `ANTHROPIC_API_KEY` too (Anthropic Console → API Keys, scoped to a workspace, with a monthly spend limit). Emails the rules can't settle then go to Claude Haiku 5.5, and job fit scoring turns on; without it, sync runs on rules alone and fit scoring is off.

`gmail.readonly` is a restricted scope. Until Google verifies the app, which includes a security assessment, a published app shows people an "unverified app" warning and at most 100 can ever connect.

## Deploying to Vercel

The web app deploys to Vercel's free plan from this repository; no custom domain is needed.

1. **Import the repository** in Vercel (Add New → Project) and set **Root Directory** to `apps/web`. Vercel detects Next.js and the pnpm workspace.
2. **Environment variables** (Production and Preview):

   | Variable                               | Value                                                                                             |
   | -------------------------------------- | ------------------------------------------------------------------------------------------------- |
   | `NEXT_PUBLIC_APP_URL`                  | The deployment's address, e.g. `https://trackr-yourname.vercel.app`                               |
   | `NEXT_PUBLIC_SUPABASE_URL`             | As in development                                                                                 |
   | `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | As in development                                                                                 |
   | `DATABASE_URL`                         | Supabase's **transaction pooler** connection string (port 6543), which suits serverless functions |
   | `ENABLE_EXPERIMENTAL_COREPACK`         | `1`, so Vercel installs the pnpm version pinned in `package.json`                                 |

3. **Supabase**, under Authentication → URL Configuration: set the site URL to the deployment's address and add `https://<deployment>/auth/callback**` to the redirect URLs, keeping the `localhost` entry for development. Keep anonymous sign-ins on for the demo. Password reset emails need [your own SMTP server](https://supabase.com/docs/guides/auth/auth-smtp): Supabase's built-in one only writes to members of your Supabase team.
4. **Migrations** run from your machine against the same database: `pnpm db:migrate`.
5. Optionally, under Settings → Functions, pick the region closest to your Supabase project.

Share `https://<deployment>/demo` to open a demo workspace in one click.

## How it was built

**Events, not a status column.** Every change to an application is an append-only event, and its status is worked out from them. That one decision is what makes automatic updates explainable and undoable.

**Rules first, then a model where measurements showed a gap.** Email is classified by deterministic rules, which are cheap, fast and testable. Claude was added only after a labeled benchmark of a real inbox showed where the rules fell short, and it only sees what they can't settle.

**A real inbox changed the design.** The first sync of a real inbox found 11 applications; after the fixes, the same 90 days produced 65. Sync now reads oldest first, so rejections don't arrive before the applications they close, and dates decide which application an email belongs to.

**Tested at every level.** Domain logic and the extension have unit tests. Services run against an in-memory Postgres (PGlite), with a fake Gmail and a fake model. Playwright drives the demo in a real browser and scans each page with axe.

**Known limits.**

- Google hasn't verified the app for Gmail: connecting shows a warning, and at most 100 people can ever connect.
- Sync runs on a button and an hourly schedule; there are no push notifications from Gmail.
- Assessment reminders reach one email address until a domain is verified with Resend.
- The extension installs from the repository rather than the Chrome Web Store.

## Email classification accuracy

Measured on one real inbox, labeled by hand: 202 messages, split by message id into a half for tuning and a held-out half for measuring. These are the held-out 103.

| Measure                          | Rules (first version) | Rules (now) | Rules + Claude Haiku 5.5 |
| -------------------------------- | --------------------- | ----------- | ------------------------ |
| Of what it reads, job email      | 41%                   | 78%         | 92%                      |
| Job email it reads               | 100%                  | 92%         | 92%                      |
| Classified correctly (job email) | 89.5%                 | 92.1%       | 92.1%                    |
| Confident wrong updates          | 4                     | 2           | 2                        |
| Model calls / cost per call      | –                     | –           | 10 of 103 / $0.0003      |

The inbox had no interviews or offers in it, so those rest on fictional test emails alone. Half of the rejections in the held-out half were missed, with or without the model. The rules were also tuned on this inbox before the split, which flatters them.

## Scripts

| Command                                    | Description                                                                   |
| ------------------------------------------ | ----------------------------------------------------------------------------- |
| `pnpm dev`                                 | Start the web app in development mode                                         |
| `pnpm build`                               | Build all workspace packages                                                  |
| `pnpm lint`                                | Lint all workspace packages                                                   |
| `pnpm typecheck`                           | Type-check all workspace packages                                             |
| `pnpm test`                                | Run all test suites                                                           |
| `pnpm db:migrate`                          | Apply database migrations to `DATABASE_URL`                                   |
| `pnpm db:seed --email <email> [--reset]`   | Add demo applications to an account (`--reset` replaces existing ones)        |
| `pnpm benchmark:export --email <email>`    | Copy an account's synced Gmail into `.benchmark/` (local, gitignored)         |
| `pnpm benchmark:label`                     | Label the exported emails at http://127.0.0.1:4100                            |
| `pnpm benchmark:run [--classifier hybrid]` | Score the email classifier (rules, or rules + Claude) against labels          |
| `pnpm format`                              | Format the repository with Prettier                                           |
| `pnpm check`                               | Run formatting check, lint, typecheck and tests                               |
| `pnpm --filter @trackr/web test:e2e`       | Playwright tests of the demo in local Chrome (build first; uses `.env.local`) |
