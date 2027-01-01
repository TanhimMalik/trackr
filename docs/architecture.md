# Architecture

Callback is one Next.js application holding the UI, the API and the business logic, plus a Chrome extension and a shared package of pure domain code, backed by PostgreSQL. There are no queues or background workers.

This document covers how the parts fit and the rules that aren't obvious from the code.

```
 Chrome extension      Vercel Schedules   Gmail API          Claude API
        │ bearer token      │ hourly          ▲ read-only        ▲ unclear email,
        │                   │                 │                  │ job fit
        ▼                   ▼                 │                  │
 ┌───────────────────────── apps/web (Next.js) ──────────────────────────┐
 │  pages, server actions, API routes  ─►  services  ─►  db, integrations │
 └───────────────────────────────┬───────────────────────────────────────┘
                                 ▼
              PostgreSQL (Supabase)      packages/domain: pure rules,
                                         shared with the extension
```

## Layers

- **`packages/domain`** has no React, database or network code. Status rules, matching, email classification and fit scoring are pure functions here.
- **`server/services`** is the only layer that touches the database. Every function takes the acting `userId` and filters by it. ESLint enforces this.
- **Server actions and route handlers** authenticate, validate with zod, call one service and return.

## Events and status

Everything that happens to an application is an append-only event with a source (extension, email, manual or system). An application's status is never set directly; it is worked out by replaying its events in the order they happened. That makes late email harmless and undo simple: undoing marks an event as reverted and replays the rest.

`processApplicationEvent` and `revertEvent` in `services/events.ts` are the only writers of the status. A dedupe key on each event makes repeated deliveries do nothing.

- Automatic events only move a status forward: Saved, Applied, Assessment or Recruiter screen, Interview, Final round.
- Offers, rejections and withdrawals apply from any active status. After one, only a manual change moves the application.
- A manual change always wins.

The applied date comes from the first submission or confirmation, or from moving a saved job to Applied by hand. That is also when an application is given a resume: the one marked as in use, if it was already in use on that date. Older applications stay blank until the person sets one, so nothing is guessed.

## Matching

An email or a captured application is scored against existing applications by job ID, email thread, company, title and date (`packages/domain`, one weights object).

- 80 points or more is a match, 50 to 79 asks the person, less is no match.
- Two close candidates also ask. Callback never guesses between two roles at one company.
- Hiring platforms such as Greenhouse are never treated as the company.

## Email

1. **Relevance.** Sender, subject and snippet are scored; at least two kinds of evidence are needed. For other mail only the message ID is kept. The person's own replies, school admissions, support tickets and other trackers never count.
2. **Rules.** The body is read into memory, classified by phrase rules, and discarded.
3. **Claude, only if the rules can't settle it.** It has no tools, its answer must fit a schema, and the quote it gives as evidence must appear in the email.
4. **Decision.** Confidence, the match and the person's settings decide what happens:

| Confidence   | With a clear match                      |
| ------------ | --------------------------------------- |
| 0.95 or more | Applied                                 |
| 0.75 to 0.94 | Applied, marked as automatic, with undo |
| 0.50 to 0.74 | Asked about in Review                   |
| Below 0.50   | Nothing changes                         |

Claude's confidence is capped below 0.95 unless the rules agree, and offers or rejections it finds alone always ask. Dates decide which application an email belongs to: an interview invitation after a rejection starts a new application.

An assessment's due date is read by rules alone. It is set only when the wording clearly means a deadline, so "we'll reply within 3 days" or an ambiguous 3/4 sets nothing. Several emails can be about one assessment: a date the person set wins, then a date an email states, and a reminder that repeats "within 5 days" never pushes the deadline back.

Reminders for those dates go out by email after the hourly sync. Each one is a notification with a dedupe key, saved in the same transaction that sends the email: a failed email is tried again on the next run, and a sent one never repeats. Sync ignores mail from the reminder's own sender, which would otherwise read as a new assessment.

Sync reads small batches, oldest first, and saves its place after each one. A failed message is tried again on later syncs for three days, and a revoked connection asks to reconnect.

## Extension

Content scripts run only on Greenhouse, Lever and Ashby. An application counts as submitted only when a confirmation follows a form seen in the same tab, so a page that merely says "thank you for applying" does nothing. Submissions carry an ID made in the browser and wait in an outbox when offline, so retries are safe.

The extension connects with a one-time code and gets a one-hour access token and a rotating refresh token. Tab triage asks for its own permission the first time and reads only the current window.

Job boards change their pages, so try a real posting on each one before a release.

## Job fit

Claude rates four parts of a posting against the resume profile: skills (40 points), seniority (25), industry (20), and location and pay (15). Code turns the ratings into points, so equal ratings always score the same. What a posting doesn't say scores low, and a rating without a real quote from the posting is capped.

The resume file is never stored, only the profile read from it. Scores haven't been checked against real outcomes yet, so treat them as a second opinion.

## Privacy and security

- Email bodies are never stored or logged. Callback keeps the sender, subject, date, Gmail's short preview and what it found.
- The logger drops any field that isn't on an allowlist.
- Gmail tokens are encrypted with AES-256-GCM and never reach the browser. Extension tokens are stored as hashes.
- Row-level security is on with no policies, and Supabase's Data API is off, so the public key can't read any table.
- People can export their data, delete synced email data, and delete the account.
