# Z Plan: decisions

> This file is updated with each new decision. Every entry says what was decided, why, and which alternatives were rejected. When code and this file disagree, fix one of them in the same commit.

Dates are when the decision landed in code or was settled in discussion. Newest topics are not always last: entries are grouped by area.

---

## Product and scope

### D1. Finish the free tier before any paid AI feature
- **What:** the free planning tier (goals, milestones, tasks, backlog, calendar, progress pages and graphs, notifications, visual polish) is completed and reliable before any premium AI feature is built.
- **Why:** the free tier is the core of the product and the part people use every day. AI planning on top of an unreliable scheduler would multiply its bugs. A complete free tier is also what gets shown in a portfolio or an interview.
- **Rejected:** building the AI planner in parallel with the free tier; shipping a thin free tier as a funnel to paid features.
- **When:** November 2026, confirmed 8 December 2026.

### D2. Planning respects capacity and never punishes
- **What:** plans account for capacity, health, sleep, habits, energy, deadlines and experience. When the user falls behind, Z Plan offers recovery options and, sometimes, a goal recalibration the user approves. It does not nag and does not pile missed work onto the next day.
- **Why:** guilt and overload make people abandon plans. A plan that adapts keeps working after a bad day.
- **Rejected:** automatic rescheduling that ignores the user's circumstances; repeated reminders and guilt-inducing prompts; rigid schemas and static questionnaires for the future AI profile.
- **When:** November 2026.

## Tasks

### D3. Adding a task opens its own detail page
- **What:** creating a standalone task opens a dedicated page (`/tasks/new`, then the task's page) with a title, a description, steps to tick, and resources (a name and an optional http(s) link).
- **Why:** a task should hold everything needed to do it, not just a name in a list.
- **Rejected:** a small modal or an inline row with only a title.
- **When:** 8 December 2026 (`32cb174`, `5803867`).

### D4. A task's progress comes from its steps, not from a separate status
- **What:** the task page shows progress as completed steps over all steps (for example 3/5 and a progress bar). There is no separate status field for the user to set on a task.
- **Why:** the user asked why a task would need a status when completed steps already show how far it has gone. Two sources for the same fact can disagree.
- **Rejected:** a manual To do / In progress / Done status on each task.
- **Note:** the work session behind a task still has a scheduling lifecycle (`pending`, `scheduled`, `in_progress`, `completed`). That says where it is on the calendar, not how much of the work is done.
- **When:** 8 December 2026.

## Backlog and calendar

### D5. Backlog: free reordering. Calendar: only inside the session's window
- **What:** in the backlog, any pending session can be dragged to any day from today on, in any order (`backlog_position`). Once a session is booked on the calendar, it can only be booked or moved to days inside its window. A goal session's window is its milestone's stretch (the day after the previous milestone's target up to its own target), or after the last milestone up to the goal's deadline. A standalone task's window has no end. The API refuses a booking or move outside the window, and the calendar dims the other days while dragging.
- **Why:** the backlog is a to-do list and should be easy to rearrange. The calendar carries the capacity assumptions: if a milestone's sessions could slide past its target, the plan's capacity numbers would stop meaning anything.
- **Rejected:** the old rule that a scheduled task could not move backward at all; the same restriction on the backlog; no restriction anywhere.
- **When:** 8 December 2026 (`32cb174`, `5803867`; `server/app/services/session_window.py`).

### D6. A booked session leaves the backlog at once
- **What:** booking a session removes it from every cached backlog right away. Cancelling the slot brings it back.
- **Why:** the user saw scheduled tasks stay on the board until the start was cancelled. A task should be in one place at a time.
- **Rejected:** waiting for a later refetch to hide it.
- **When:** 9 December 2026 (`f6b7445`).

### D7. On touch screens, tap books and press-and-hold (0.35 s) drags
- **What:** a quick tap on an empty time books one 15-minute step, like a mouse click, with the same past and overlap rules. Pressing and holding for 350 ms drags out a longer range or moves an existing slot (`TOUCH_HOLD_MS = 350`).
- **Why:** the calendar library only selects on touch after a one-second long press, so a tap did nothing on phones. A short hold keeps dragging possible without stealing the scroll gesture.
- **Rejected:** the library's default one-second long press; dragging on a plain touch (it conflicts with scrolling).
- **Caveat:** tested on an emulated phone, not yet on a real one.
- **When:** 8 December 2026 (`34f0530`).

### D8. Only confirmed time counts as progress
- **What:** after a session, the user confirms the minutes they really worked. Goal progress and hours per day come from confirmed minutes, not from booked time.
- **Why:** booked time is a plan, not work done. Progress graphs should show what happened.
- **Rejected:** counting every booked or started session as done.
- **When:** 8 December 2026 (`32cb174`).

### D9. Goals have a minimum session length
- **What:** the add-goal flow has a Sessions step that sets `min_session_duration` (5 minutes to 8 hours). A slot shorter than that is refused.
- **Why:** some work is not worth starting in a 10-minute gap. The scheduler needs to know the smallest useful block.
- **Rejected:** one global minimum for every goal.
- **When:** 9 December 2026 (`388df47`).

### D30. "Every month" means calendar months counted from the start date
- **What:** a monthly goal stores only its start date and the rule "every month". Its n-th session falls n calendar months after the start, on the start's day number. When that month is too short, the session falls on the month's last day. Each date is computed from the start date, never from the previous session. Starting 10 December: 10 Dec, 10 Jan, 10 Feb, 10 Mar. Starting 31 January: 31 Jan, 28 Feb (29 in a leap year), 31 Mar, 30 Apr. Daily, weekly and every-N-days goals are also counted from the start (start + n × step), which gives the same days as before. The server (`app/services/recurrence.py`) and the add-goal form's checks (`features/goals/recurrence.ts`) use the same rule, held together by shared test cases (D32).
- **Why:** people expect a monthly task to stay on the same date, as subscriptions and calendar apps do. The gap between sessions is not stored: it follows the month being left (31 days from December, 28 from February).
- **Rejected:** a fixed 30-day gap (the date drifts: 10 Dec, 9 Jan, 8 Feb...); chaining each date from the previous one (the clamp sticks: 31 Jan, 28 Feb, then 28 Mar forever); storing a per-month gap.
- **When:** 10 December 2026, settled in discussion and implemented the same day. Goals created before this keep the sessions they already have.

### D32. The month rule is written twice but tested once: shared recurrence cases
- **What:** the planned days of a goal are computed by `occurrence_dates` in `server/app/services/recurrence.py` (what the API books) and by its twin `occurrenceDates` in `client/src/features/goals/recurrence.ts` (what the add-goal form uses to check milestones). Both have the same signature and shape: the n-th day from the start, monthly through `add_months` / `addMonths`. The expected answers live once, in `shared/recurrence-cases.json` (month clamps, 29 February, year crossing, a summer-time change, a one-day goal, daily, weekly, every N days). `pytest tests/test_recurrence.py` and `npm run test:recurrence` (plain Node, no new dependency) both run every case, so a change to one side that the other lacks fails a test. In the same review: the form now counts an irregular goal's days exactly as the API does (only the picked dates; before, it also counted the start date, so it could accept a milestone the API would leave without a session); the zod schema file no longer holds the rhythm logic, it calls `occurrenceDates`; and the API refuses `frequency_value` below 1 with a 422 (before, 0 passed validation and crashed goal creation with a 500).
- **Why:** the form must agree with the API, or it accepts milestones the API cannot honour, or rejects ones it could. One implementation for both is not possible (Python and TypeScript), so the safeguard is one set of answers both must give.
- **Rejected:** computing the days only on the server and asking it from the form (a request on every keystroke of a date picker); a client test framework such as Vitest for one check (a new dependency; Node runs the TypeScript file as it is); leaving the cases inside each test file (the two lists would drift, which is the risk being removed).
- **When:** 10 December 2026, in the refactor review of the monthly-recurrence commit `21df55d`.

## Forms

### D10. Drafts are kept until the form is submitted or cancelled, then cleared
- **What:** the add-goal form saves its draft in localStorage so a reload resumes where the user was. Submitting a goal, or confirming Cancel, clears the draft and the step progress. Cancel asks first.
- **Why:** a half-filled form should survive a reload, but a finished or abandoned one should not come back the next time.
- **Rejected:** no draft at all; keeping the draft after submit.
- **When:** 9 December 2026 (`388df47`).

### D11. URL query parameters take priority over saved local data
- **What:** when the URL and localStorage disagree about what a page should show, the URL wins.
- **Why:** a link is what the user just clicked, so it is the newest intent. Old local data must not override it.
- **Rejected:** letting a stale draft override the link.
- **When:** December 2026.

## Data and notifications

### D12. PostgreSQL is the source of truth; Redis is a rebuildable layer for notifications
- **What:** every goal, session, event and notification is written to PostgreSQL first (Neon on the preview). Redis only holds the notification dispatch queue (sorted sets, in-flight claims) and the live push. A reconciler rebuilds and requeues Redis state from PostgreSQL.
- **Why:** losing Redis must never lose data. Keeping it rebuildable means a free Redis instance with no persistence guarantees is acceptable.
- **Rejected:** Redis as a primary store; a single store with polling for notifications.
- **When:** August 2026 (design), deployed 8 December 2026 (`5861490`).

### D13. Notification pipeline: promotion, atomic dispatch, retries, fan-out, reconciliation
- **What:** due events are promoted into Redis, claimed atomically (Lua scripts) so one event is sent once, retried on failure, fanned out to the user's open connections (SSE), and swept by a reconciler for stale claims.
- **Why:** reminders must arrive once, even when a worker crashes mid-send.
- **Rejected:** a plain cron that sends whatever is due, which double-sends after a crash.
- **When:** August to November 2026.

## Authentication

### D14. Google sign-in goes through the web app's hostname
- **What:** the browser only talks to `zplan-web`, which forwards `/api/v1` to `zplan-api`. Google's callback is `https://zplan-web.onrender.com/api/v1/auth/google/callback`. The API checks the code with Google, creates the session and sets the cookies, which land on the web app's own site.
- **Why:** two `*.onrender.com` hosts are different sites, so the browser would drop `SameSite=Lax` cookies set by the API host. Going through the web host keeps the cookies first-party.
- **Rejected:** the callback on `zplan-api.onrender.com` (works, but the session cookie ends up on the wrong site and is fragile); `SameSite=None` cookies across sites.
- **When:** 8 December 2026 (`fadd9a0`, `render.yaml`).

### D15. After signing in, the user lands on the page they asked for
- **What:** a protected page redirects to `/sign-in?continue=<path>`. Email sign-in, Google sign-in and sign-up all carry that path and return to it. Only same-site paths are accepted, checked in both the browser and the API. Signed-in visits to `/sign-in` or `/sign-up` go straight to the target. The top-right Sign up / Sign in button is a plain link that keeps `?continue`.
- **Why:** sending people to the home page after sign-in loses their place. The double check prevents open redirects.
- **Rejected:** always redirecting to `/`; trusting any `continue` value.
- **When:** 9 December 2026 (`c5896d3`).

### D16. Access token in an httpOnly cookie, one shared refresh
- **What:** the access token lives in an httpOnly cookie, never in JavaScript. On a 401, the axios interceptor retries each request once, and concurrent 401s share a single `/auth/refresh` call.
- **Why:** an httpOnly cookie can't be read by injected scripts. One shared refresh avoids a storm of refresh calls.
- **Rejected:** a token in localStorage with an Authorization header.
- **When:** November 2026 (`077e4c2`).

## Deployment and workflow

### D17. Preview on Render's free plan with Neon
- **What:** `zplan-api` (Docker), `zplan-web` (Node) and `zplan-redis` (Key Value), all free and in Frankfurt, built from `feat/free-tier`. PostgreSQL is on Neon. Secrets are typed into Render's Environment tab; only `.env.example` is in Git.
- **Why:** free, close to Belgium, and enough for a preview.
- **Rejected:** paid hosting before the free tier is done; committing a `.env` file or sending secrets as files.
- **When:** 8 December 2026 (`5861490`).

### D18. One long-lived review branch; `main` is touched only by the owner
- **What:** all work collects on one branch, `feat/free-tier` (the "ghost of main"), which also feeds the live preview. The owner reviews and merges it into `main`. After a merge, a new ghost branch starts from `main`.
- **Why:** one branch is easy to review and test live. Changes scattered across many branches are hard to track.
- **Rejected:** one branch per change; pushing to `main` directly.
- **When:** 8 to 9 December 2026.

### D27. First merge of `feat/free-tier` into `main`, with the redesign
- **What:** on the owner's instruction, `feat/free-tier` (the free-tier work and the D20 to D26 redesign) was merged into `main` as a fast-forward, so both branches point at the same commit, and the preview was redeployed from it. `feat/free-tier` stays the review branch for the next round of work and starts again from this `main`.
- **Why:** the owner chose to ship the redesign now rather than review it on the preview first.
- **Rejected:** a merge commit (nothing on `main` was missing from `feat/free-tier`, so a fast-forward keeps the history straight); deploying the preview before merging.
- **When:** 10 December 2026.

### D29. Changes now go straight to `main` and are redeployed
- **What:** after each push, the work on `feat/free-tier` is merged into `main` (a fast-forward) and both Render services are redeployed, without waiting for a review. Every change is followed by a refactor review against the codebase. This replaces the review step in D18; `feat/free-tier` stays as the working branch and Render still builds from it, so both branches always point at the same commit.
- **Why:** the owner has no time to review every change while the app has no users; a refactor review after each change keeps the codebase clean instead.
- **Rejected:** keeping review-before-merge (blocks the work); deleting `feat/free-tier` now (Render builds from it).
- **When:** 10 December 2026.

## Look

### D19. No thick accent border on only the left side of a card or section
- **What:** cards and sections don't use a thick coloured stripe down their left edge. Ordinary borders are fine.
- **Why:** the owner's design preference; it looks like a generic template.
- **Rejected:** left accent stripes on session cards (removed in `f6b7445`).
- **When:** 9 December 2026.

### D20. One calm visual language, borrowed in spirit from the best planners
- **What:** the whole app moves to one look: a near-white grey canvas with the sidebar on it, each page on one white panel beside it, ink text, a single deep teal accent (`--primary`), Geist at 13–14 px, sentence-case labels, hairline borders and very soft shadows. References, without copying any of them: Linear (panel layout, density, restraint), Things 3 (round step checkboxes, quiet empty states), Sunsama (day columns in the backlog), Notion Calendar and Motion (time grid, today marker, coloured blocks), Todoist (goal shortcuts in the sidebar).
- **Why:** the owner asked for Z Plan to be as polished as those services. The old theme mixed square, uppercase, letter-spaced labels with amber gradients and grey boxes, which read as a template rather than a product.
- **Rejected:** a dark theme first (the light one is what most planners lead with, and dark can follow from the same tokens); copying one app's look wholesale; a second accent colour for actions.
- **When:** 10 December 2026 (commit a7e2b9b on `feat/free-tier`).

### D21. Each goal has its own colour, picked from its id
- **What:** eight hues (`--goal-1` to `--goal-8`) in `globals.css`. `lib/goal-color.ts` hashes a goal's id to one of them; the same colour marks the goal in the sidebar, its sessions in the backlog and the calendar, its ring and its progress chart. A standalone task has no goal and is neutral grey.
- **Why:** colour is how Motion, Notion Calendar and Todoist let you read a week at a glance. Picking it from the id needs no database column and no migration, and it never changes for a goal.
- **Rejected:** a `color` column the user chooses (more UI and a migration; can come later and override the hash); one colour for everything (the calendar becomes unreadable with several goals).
- **When:** 10 December 2026 (a7e2b9b).

### D22. Home is a day planner, not a stats page
- **What:** Home opens with the date, a greeting and the day's total, then four figures in one strip (done in the last 7 days with the change against the week before, booked in the next 7 days, sessions done, sessions kept), then today's sessions on a timeline, hours per day, sessions to confirm and the goals with their rings.
- **Why:** the first question a planner answers is "what do I do today?", as in Sunsama and Things' Today. The figures stay, but below the day. The date and greeting are rendered in the browser only, because the server's time zone is not the user's.
- **Rejected:** keeping the old stack of four separate cards with uppercase titles; a separate Today page.
- **When:** 10 December 2026 (a7e2b9b).

### D23. A goal's page shows plan against done, and a milestone timeline
- **What:** the goal page has a breadcrumb, a header with its colour, an "On track?" chart (cumulative planned hours dashed, confirmed hours filled in the goal's colour, a "Today" line and a "behind plan / on plan" pill), the next sessions, and a side column with a ring, the facts (deadline, minimum session, sessions done) and the milestones as a vertical timeline with the current one marked "Now".
- **Why:** like Linear's cycle chart, one picture says whether the goal is on track. The timeline shows where you are in the goal without reading dates.
- **Rejected:** a plain progress bar only; a burndown going down to zero (harder to read when the plan changes).
- **When:** 10 December 2026 (a7e2b9b).

### D24. Backlog as day columns, calendar on a scrolling time grid
- **What:** the backlog is one white board with open day columns split by hairlines (no grey boxes), today's date in an accent circle, white session cards with the goal's dot, and a dashed square for a task. The calendar repaints FullCalendar's classic theme through its `--fc-classic-*` variables, puts the title on the left, opens on 7:30, scrolls inside a frame the height of the screen, and shows soft blocks in the goal's colour. Every behaviour stays as it was: free reordering in the backlog, the movement window for scheduled sessions, tap to book and press-and-hold to drag on touch.
- **Why:** Sunsama's columns make a week of work easy to scan; Notion Calendar's grid opens on the working day instead of midnight. Restyling through the theme's own variables keeps the calendar's logic untouched.
- **Rejected:** replacing FullCalendar with a custom grid (risk to the drag and window rules for no visible gain); a 24-hour page that scrolls with the whole window.
- **When:** 10 December 2026 (a7e2b9b).

### D25. Shared building blocks for every page
- **What:** new shared components: `PageHeader` and `SectionLabel`, `EmptyState` (an icon, one line, an optional action), `ProgressRing` (in the goal's colour), and `Logo` (an SVG mark, also the favicon). The `components/ui` primitives (button, input, card, badge, select, dialog and the rest) were restyled once, so every page picks the look up from them.
- **Why:** one change in a root component shows everywhere, and pages stay short.
- **Rejected:** styling each page by hand; keeping the old raster favicon and image logo.
- **When:** 10 December 2026 (a7e2b9b).

### D26. Sign-in and the Add Goal flow are focused pages
- **What:** sign-in and sign-up are one column (Google first, then email) beside a panel that shows a sample week in Z Plan; the panel hides on phones. The Add Goal flow sits on the grey canvas with only the logo, in one white card with a segmented step bar, "Step n of 6" above the title, and the buttons in the card's footer. Frequency choices are radio cards.
- **Why:** a first visit should show what the app does; a multi-step form reads best without the sidebar around it.
- **Rejected:** a marketing landing page (not needed for the free tier yet); keeping the separate unstyled step pages.
- **When:** 10 December 2026 (a7e2b9b).

### D28. A small Settings page: theme, time format, account
- **What:** a gear at the foot of the sidebar (and "Settings" in the avatar menu) opens `/settings`, one short page with two cards. **Appearance:** Light, Dark or System (follows the device), shown as small drawings of the app; and a 12-hour or 24-hour clock, used by the calendar, the agenda on Home, the goal page, the backlog's booking bar and the sessions to confirm. **Account:** the display name (4 to 50 characters, saved with `PATCH /api/v1/auth/me`), the email, the sign-in method (Google or email and password) and Log out. The theme and clock are kept in the browser (`localStorage`: `theme` from next-themes, `zplan.timeFormat`); the name is kept on the server. Light stays the default. Dark mode is a second set of the same design tokens in `globals.css`; the few hard-coded white and grey values in pages and calendar CSS were replaced by tokens (`--card`, `--secondary`, `--surface-sunken`, `--unavailable`, and `--tint-base` / `--tint-ink` for the goal-colour tints), so every page follows the theme.
- **Why:** a theme is the one setting people expect; the clock format is the other thing that changes how every screen reads. Display choices belong to the device (a phone in dark mode, a laptop in light), and keeping them in the browser needs no migration and no request on each page. The name rule lives in one place on each side (`clean_name` in the API, `features/auth/constants.ts` in the web app) and sign-up uses the same rule (see D31).
- **Rejected:** storing the theme on the account (needs a migration, and would flash the wrong theme until the user loads); changing email or password here (needs re-verification flows the free tier does not have yet); week-start and notification switches (nothing in the app uses them yet, so they would do nothing); a settings dialog instead of a page (a page has its own address and room to grow).
- **When:** 10 December 2026.

### D31. One display-name rule for sign-up and Settings, owned by the account feature
- **What:** a display name is trimmed, then must be 4 to 50 characters, wherever it is entered. In the API, `clean_name` in `app/schemas/auth.py` does both steps and gives one message ("Name must be 4 to 50 characters"); `UserRegister` and `UserUpdate` both call it, so sign-up now trims too. In the web app, the bounds live in `features/auth/constants.ts`; the sign-up form and the Settings name field both read them, so sign-up shows the rule under the field instead of a vague server error.
- **Why:** the refactor review of D28 found the rule was only shared on paper: Settings trimmed and checked 4 to 50, while sign-up did not trim on the server and only checked "not empty" in the form. A name is part of the account, not of Settings, so its rule sits with the auth feature that both pages already depend on.
- **Rejected:** keeping the constants under `features/settings` (sign-up would import from a settings feature it has nothing to do with); a validity check plus a separate strip at each call site (two steps that can drift apart again).
- **When:** 10 December 2026, in the refactor review of the Settings commit `1b641f1`.
