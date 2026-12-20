# F3H Member Hub

The member dashboard for the F3H community. Members sign in with their email, mark attendance at the Saturday and Monday meetings, earn points, and compete on a weekly leaderboard. It is also the home for future F3H apps.

**Stack:** Next.js 15 (App Router, TypeScript, Tailwind CSS) + Supabase (Postgres, email sign-in, row-level security).

## What members get

| Screen | What it does |
| --- | --- |
| **Sign in** | Email plus a 6-digit code sent to that email. No passwords. Only emails on the member list can sign in. |
| **Dashboard** | Next meeting with countdown, this week's points and rank, all-time points, attendance rate, streak, top 5 this week, apps. |
| **Attendance** | Live check-in card: enter the meeting code during the check-in window. History, streak and rate. |
| **Leaderboard** | Weekly (Monday to Sunday, IST) with a week picker, this month, and all time. Podium, rank changes vs the previous period, badges. |
| **Apps** | The F3H app library. Apps open in a new tab or inside the hub. |
| **Profile** | Details, totals and badges. |

Admins also get:

| Screen | What it does |
| --- | --- |
| **Meetings** | One-click "Create this Saturday's / Monday's meeting", custom meetings, delete. |
| **Meeting detail** | Reveal or rotate the check-in code, open the full-screen **presenter view** to share on screen, see who checked in, add or remove attendance by hand. |
| **Members** | Search, add, edit, deactivate. **Import a CSV** (name, email, phone) with a preview step and duplicate detection. Export members with points. |
| **App registry** | Add your other apps (URL, icon, category, open in new tab or inside the hub, live or coming soon), reorder, hide. |

## Points and rules

- Saturday meeting: **250 points**. Monday meeting: **150 points**. Special sessions: any value you set.
- **Check-in rule:** a member can mark attendance only by entering the meeting's 6-character code, and only from 10 minutes before the start until 30 minutes after. One check-in per member per meeting. All of this is enforced in the database (`check_in` function), not in the browser, and members can never read the code through the API.
- Badges: **Perfect Week** (both meetings in a week), **Streak 4 / 8 / 12** (meetings in a row), **Early Bird** (checked in before the start).
- Ties on the leaderboard go to whoever checked in first.

## Set up (about 15 minutes)

### 1. Create a Supabase project

1. Create a free project at [supabase.com](https://supabase.com). Pick the Mumbai region (`ap-south-1`) for members in India.
2. In **SQL Editor**, paste and run `supabase/migrations/20261202000000_init.sql`.
   (Or, with the Supabase CLI: `supabase link --project-ref <ref>` then `supabase db push`.)
3. **Authentication → Sign In / Providers → Email**: keep Email enabled and leave "Allow new users to sign up" **on**. A member's account is created on their first sign-in, and the database rejects any email that is not on the member list.
4. **Authentication → Email Templates → Magic Link**: replace the body with the contents of `supabase/templates/otp.html` (it shows the 6-digit `{{ .Token }}`). Do the same for **Confirm signup**.
5. **Authentication → URL Configuration**: set Site URL to where you deploy the app.
6. For real use, set up custom SMTP under **Project Settings → Authentication → SMTP** (for example with Resend or Gmail). Supabase's built-in mailer only sends a few emails an hour.

### 2. Run the app

```bash
cp .env.example .env.local   # fill in URL and anon key from Supabase → Project Settings → API
npm install
npm run dev                  # http://localhost:3000
```

### 3. Make yourself the admin

1. Add yourself to the member list (SQL Editor):
   ```sql
   insert into public.members (full_name, email, phone) values ('Your Name', 'you@example.com', '');
   ```
2. Sign in once on the app with that email.
3. Grant admin:
   ```sql
   insert into public.user_roles (user_id, role)
   select user_id, 'admin' from public.members where email = 'you@example.com';
   ```
4. Refresh. The **Admin** section appears in the sidebar. Import the rest of the members from **Admin → Members → Import CSV**.

### 4. Deploy

Deploy to [Vercel](https://vercel.com) (import the GitHub repo, add the two `NEXT_PUBLIC_SUPABASE_*` environment variables). Then update the Supabase Site URL.

## Trading journal

Each member gets a private **Journal** (sidebar) to log BUY, SELL, Opening balance, Bonus and Split entries for NSE and BSE stocks. The app rebuilds holdings from those entries and shows them by stock, sector and portfolio.

- **Profit on sells uses FIFO**: the oldest shares still held are sold first. Each portfolio keeps its own FIFO order.
- **Bonus and split** multiply the shares in every existing lot and divide its cost, so total cost and buy dates stay the same.
- A sell can never exceed the shares held on that date; the API checks this on every add, edit and delete.
- Taxes, charges, dividends, rights, buybacks, mergers and transfers are not in Phase 1.
- **Privacy**: row-level security limits every journal row to its owner. Admins see only anonymous totals (Admin → Journal totals). Members can opt in to show their overall % return on the Leaderboard; only name and % are shared.
- **Import** (Journal → Import): Zerodha tradebook, Groww order history and ICICI Direct transaction statement (CSV or .xlsx). Columns are found by name, part-fills are combined, broker codes and ISINs are matched to NSE symbols using NSE's equity list, trades already in the portfolio are skipped, and every trade is reviewed before saving.
- **Set up**: run `supabase/migrations/20261218100000_trading_journal.sql` in Supabase's SQL Editor.

## Investor habits

Members open **Habits** to build good investing habits and write a weekly learning.

- **5 daily habits** ticked on market days (Mon–Fri): followed my plan (no impulse trades), logged today's trades, 20 minutes of learning, respected my risk rules, checked prices at most twice. 4 pts each (up to 100 a week).
- **3 weekly habits**: portfolio review, studied one company in depth, invested savings as planned. 20 pts each (up to 60).
- **Weekly learning**: biggest learning, a mistake made or avoided, one thing to do next week. 40 pts. Next week's page reminds the member what they said they would do.
- Score out of 200 with a level (Getting started, Building habits, On track, Disciplined investor), a streak of weeks at 120+ pts, an 8-week chart and a "focus habit" (the weakest habit over the last 4 weeks).
- Members can fill in this week and last week only; future days are locked. Habits and points are set in `src/lib/habits/config.ts` (keep the keys in step with `public.habit_kind()` in the SQL).
- **Privacy**: ticks and learnings are private. Other members see only weekly habit points on the Habit board, and learnings the author chose to share on the Learnings wall.
- **Set up**: run `supabase/migrations/20261218200000_habit_tracker.sql` in Supabase's SQL Editor.

## Adding future apps

Go to **Admin → App registry**, edit the app, paste its URL, choose "In a new tab" or "Inside the hub", and set it **Live**. Five existing apps are pre-listed as "Coming soon". If an app shows blank inside the hub, its host blocks framing: switch it to "In a new tab".

For deeper integration later (single sign-on into child apps), the child app can verify the member's Supabase session. That's a follow-up.

## Changing meeting times

The "Create this Saturday/Monday meeting" buttons use the times in `src/lib/config.ts` (IST). Currently "F3H Mission" on Saturday at 8:00 PM (90 minutes) and "Inner Circle Master Mind" on Monday at 9:00 PM (60 minutes).

## Development

```bash
npm test             # unit tests (IST week maths, badges, CSV parsing)
npm run typecheck
npm run build

# Database tests on plain Postgres (no Supabase needed):
psql -d <scratch db> -f supabase/tests/stub_supabase.sql -f supabase/migrations/20261202000000_init.sql -f supabase/migrations/20261218000000_others_sector.sql -f supabase/migrations/20261218100000_trading_journal.sql -f supabase/migrations/20261218200000_habit_tracker.sql
psql -d <scratch db> -f supabase/tests/checkin_test.sql -f supabase/tests/others_sector_test.sql -f supabase/tests/journal_test.sql -f supabase/tests/habits_test.sql

# Full local stack (Docker):
npx supabase start   # then use the printed API URL and anon key in .env.local
                     # sign-in emails appear in Mailpit at http://127.0.0.1:54324
```

## Project layout

```
src/app/login                 sign-in
src/app/(hub)/...             member screens (dashboard, attendance, leaderboard, apps, profile)
src/app/(hub)/admin/...       admin screens
src/app/present/[id]          full-screen check-in code for the meeting host
src/components                UI, shell, hub and admin components
src/lib/journal               trading journal maths (FIFO engine), entry rules, data loading
src/lib                       Supabase clients, queries, IST time helpers, badges, CSV
supabase/migrations           database schema, security rules and functions
supabase/tests                SQL behaviour tests
```

## Webinar landing page (`/class`)

A public, long-form sign-up page for the free Sunday 11 AM Telugu class. No sign-in needed. All wording lives in `src/lib/landing/content.ts` (education-only rules are at the top of that file).

- **Ad-matched headlines:** `/class?v=retire`, `?v=3s`, `?v=10yr`, `?v=seed`; anything else shows the default `plan` headline. Add `v=...` to each ad's link.
- **Class date** rolls to the next Sunday by itself, 30 minutes after the start (`CLASS_SCHEDULE`).
- **Testimonials:** three slots in `TESTIMONIALS`, all `show: false`. The section stays hidden until at least one is switched on.
- **Sign-up flow:** pop-up form → `POST /api/register` → saved in `webinar_registrations` → Graphy auto-enrol → the Meta pixel fires `CompleteRegistration` with the same event id. If Graphy fails, the success screen shows a button to the Graphy course instead.

### Setup

1. Run `supabase/migrations/20261220000000_webinar_registrations.sql` in the Supabase SQL Editor.
2. Add these environment variables in Vercel (server-only, never `NEXT_PUBLIC_`):

| Variable | Needed | What |
| --- | --- | --- |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase → Project Settings → API → service_role / secret key |
| `GRAPHY_MID`, `GRAPHY_API_KEY` | Yes | Same values as the Lovable site's secrets |
| `NEXT_PUBLIC_META_PIXEL_ID` | No | Defaults to the F3H pixel `2236155560459506` |
| `GRAPHY_PRODUCT_ID` | No | Defaults to the free course `6aeb68a460cb38979a689226` |
| `SHEET_WEBHOOK_URL` | No | Google Apps Script web app that appends each sign-up to a sheet |
| `LANDING_HOSTS` | When moving the domain | e.g. `familyfinancialfreedomhub.com,www.familyfinancialfreedomhub.com`: on these hosts `/` shows the landing page |

3. Test on the Vercel preview link (`/class`), then point the domain at Vercel and set `LANDING_HOSTS`.
