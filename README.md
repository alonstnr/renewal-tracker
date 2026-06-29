# Regulatory Renewal & License Tracker

A system-of-record that tracks every **license, permit, certification, and filing deadline** a
business faces across jurisdictions — built on a **maintained, proprietary regulatory dataset**.

The value (and moat) isn't the reminders: it's the dataset that tells each customer *what they're
even subject to*, the thing they can't assemble themselves. This MVP implements that concept for a
**generic / multi-vertical** dataset, with a deadline dashboard and full CRUD, on top of **Airtable**.

## What's in the box

- **Google sign-in & roles** — sign up / sign in with a Google account (Auth.js). Users are stored
  in an Airtable `Users` table with a `standard` or `admin` role. Each user sees only **their own**
  businesses/licenses on the dashboard; **admins** are superusers (see everyone's data) and are the
  only ones who can view/manage the Regulatory Dataset.
- **Compliance dashboard** — KPI cards (overdue, due ≤30 / 31–60 / 61–90 days, active) and a deadline
  table sorted by urgency with color-coded badges.
- **Regulatory Dataset** — the maintained corpus of `Requirements` (licenses/permits/certs/filings),
  each tied to a jurisdiction, vertical, renewal frequency, fee, lead time, and official source.
- **Businesses** — your tracked entities. Each has a **Discovery** view that matches the business's
  vertical/state against the dataset and lets you start tracking a requirement in one click.
- **Licenses** — a tracked instance of a requirement held by a business: status, dates, license
  number, assignee, notes, document attachments, and a **renewal checklist**.

All data lives in Airtable; the Next.js app reads/writes it server-side only.

## Tech stack

- **Next.js 14** (App Router) + **TypeScript** + **Tailwind CSS**
- **Airtable** as the database (official `airtable` SDK, server-side only)
- **Auth.js v5** (`next-auth`) with the Google provider for authentication (JWT sessions)

## Getting started

### 1. Install

```bash
npm install
```

### 2. Configure Airtable

Create a [Personal Access Token](https://airtable.com/create/tokens) with scopes
`data.records:read`, `data.records:write`, `schema.bases:read`, `schema.bases:write`.

```bash
cp .env.example .env.local
# edit .env.local — set AIRTABLE_API_KEY, and AIRTABLE_WORKSPACE_ID to create a new base
```

### 3. Provision the base + seed sample data

```bash
npm run setup:airtable
```

This creates the `Jurisdictions`, `Requirements`, `Businesses`, `Licenses`, and `Tasks` tables and
seeds a small multi-vertical sample (including licenses that are overdue, due-soon, and future so the
dashboard has something to show). It prints the new `AIRTABLE_BASE_ID` — paste it into `.env.local`.

> Already have a base? Set `AIRTABLE_BASE_ID` instead of `AIRTABLE_WORKSPACE_ID` and the script will
> provision/seed that base in place. Re-running is safe: tables/fields are only created when missing,
> and seeding is skipped if `Requirements` already has rows.

### 4. Configure Google sign-in

Create an OAuth client in the [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
(**Create OAuth client ID → Web application**) and add these **Authorized redirect URIs**:

```
http://localhost:3000/api/auth/callback/google          # local dev
https://<your-vercel-domain>/api/auth/callback/google   # production
```

Then fill in `.env.local`:

```bash
AUTH_SECRET=...           # openssl rand -base64 32
AUTH_GOOGLE_ID=...
AUTH_GOOGLE_SECRET=...
ADMIN_EMAILS=you@example.com   # auto-promoted to admin on first sign-in
```

> On Vercel, add the same `AUTH_*`, `ADMIN_EMAILS`, and `AIRTABLE_*` variables in
> **Project → Settings → Environment Variables**, then redeploy. Vercel sets the deployment URL
> automatically, so `AUTH_URL` is not required.

### 5. Run

```bash
npm run dev
# http://localhost:3000  → redirects to /signin
```

## Authentication, roles & data scoping

- **Sign up = sign in.** Signing in with Google creates the user's `Users` row automatically on
  first visit (open self-serve). Sessions are JWTs; the user's role + record id are embedded in the
  token so no extra Airtable lookup is needed per request.
- **Roles.** Emails listed in `ADMIN_EMAILS` are promoted to `admin` on sign-in; everyone else is
  `standard`. You can also flip a `Role` manually in the Airtable `Users` table.
- **Scoping.** Ownership is anchored on `Businesses.Owner` (a link to `Users`); licenses and tasks
  inherit ownership through their business. `standard` users only see/edit their own data;
  `admin` users see everything and exclusively access the **Regulatory Dataset**.
- **Enforcement is server-side.** Every page and every `/api/*` route checks the session and
  ownership (401/403), so scoping can't be bypassed by calling the API directly — it isn't just
  hidden nav links.

## Data model

| Table | Purpose | Key fields |
|---|---|---|
| **Users** | App accounts (Google sign-in) | `Email`, `Name`, `Role` (standard/admin), `GoogleSub`, `LastLogin` |
| **Jurisdictions** | City/County/State/Federal bodies | `Name`, `Level`, `State`, `Parent` |
| **Requirements** | The maintained regulatory dataset | `Name`, `Category`, `Jurisdiction`, `AppliesToVertical`, `RenewalFrequency`, `TypicalFee`, `LeadTimeDays`, `Description`, `SourceURL`, `LastVerified` |
| **Businesses** | Customer entities | `Name`, `Vertical`, `State`, `Address`, `ContactEmail`, `Owner` (→ Users) |
| **Licenses** | A requirement held by a business | `Business`, `Requirement`, `LicenseNumber`, `Status`, `IssueDate`, `NextDueDate`, `AssignedTo`, `Notes`, `Documents` |
| **Tasks** | Renewal checklist items | `Title`, `License`, `DueDate`, `Done` |

Table and field names are defined once in [`lib/schema.ts`](lib/schema.ts) and shared by both the app
and the setup script, so the database and code can't drift apart.

## Project layout

```
auth.ts              # Auth.js (Node): Google provider + Airtable user upsert
auth.config.ts       # Edge-safe auth config used by middleware
middleware.ts        # Redirects unauthenticated requests to /signin
app/                 # App Router pages + API route handlers
  page.tsx           # Dashboard (per-user scoped)
  signin/            # Google sign-in page
  businesses/        # List + detail (with Discovery)
  licenses/          # List + detail (editor + checklist)
  requirements/      # Regulatory dataset manager (admin-only)
  api/
    auth/            # Auth.js route handler ([...nextauth])
    …                # Route handlers wrapping lib/airtable.ts (session + ownership enforced)
components/           # Client components (forms, discovery, checklist, user menu…)
lib/
  schema.ts          # Table/field names + enums (single source of truth)
  airtable.ts        # Server-only Airtable client + typed CRUD + scoping helpers
  session.ts         # getCtx() — current user's scoping context
  api-auth.ts        # requireCtx() / requireAdmin() for route handlers
  types.ts           # Shared TS types
  dates.ts           # Due-date bucketing + urgency helpers
scripts/
  setup-airtable.ts  # Provision schema + seed sample data
```

## Roadmap (intentionally out of scope for this MVP)

- **Email/SMS reminders** — scheduled job emailing upcoming/overdue renewals (Postmark/Twilio).
- **AI rule-change monitoring** — LLM + scraping to watch jurisdiction sources and flag when a rule
  or fee changes (the document's "AI monitoring" differentiator).
- **In-app document upload** — currently the `Documents` attachment field is read/linked; uploads are
  done in Airtable.
- **Stripe billing & team seats** — auth + per-user data scoping are in place; subscription billing
  and multi-user organizations are the next step.
