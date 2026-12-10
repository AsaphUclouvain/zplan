```
═══════════════════════════════════════════════════════════════
Flow — Settings: theme, time format, name           (D28)
═══════════════════════════════════════════════════════════════

Ways in
  ├─ gear "Settings" at the foot of the sidebar   [components/sidebar.tsx]
  │    (same sidebar inside the phone menu)
  └─ avatar menu → Settings                        [features/auth/components/user-button.tsx]
  │
/settings  (server)  app/(dashboard)/settings/page.tsx
  │  requireUser() → signed out? → /sign-in?continue=/settings
  └─ SettingsView                                  [features/settings/components/]
       ├─ AppearanceSection
       └─ AccountSection

── Theme ───────────────────────────────────────────────────────

First paint
  app/layout.tsx → ThemeProvider (next-themes)     [components/theme-provider.tsx]
  │  inline script reads localStorage["theme"] before React:
  │    "dark"   → <html class="dark">
  │    "system" → class from prefers-color-scheme
  │    none     → light (default)
  └─ globals.css: :root = light tokens, .dark = dark tokens
       every page, the calendar CSS and the goal tints read tokens only

Click Light | Dark | System
  └─ setTheme(value) → localStorage["theme"] + class on <html>
       no request, no reload; System keeps following the device

── Time format ─────────────────────────────────────────────────

Click 12-hour | 24-hour
  └─ setTimeFormat(v)                              [lib/preferences.ts]
       ├─ localStorage["zplan.timeFormat"]
       └─ notify subscribers → every useTimeFormat() re-renders
            (other tabs follow through the storage event)

Readers
  useFormatTime() → "2:30 PM" | "14:30"
     Home agenda, goal page sessions, backlog booking bar,
     sessions to confirm
  formatHour() + useTimeFormat()
     calendar hour labels "2 PM" | "14:00", event times
  Server render uses 12-hour, then the browser value (no mismatch:
  useSyncExternalStore with a server snapshot).

── Name ────────────────────────────────────────────────────────

Type a new name → "Save" appears (only when it changed)
  │  client check: 4–50 characters after trimming   [features/settings/constants.ts]
  │
  ├─ PATCH /api/v1/auth/me { name }                [features/settings/api/use-update-me.ts]
  │    API  api/v1/auth.py → AuthService.update_me
  │         UserUpdate trims and checks is_valid_name (same rule as sign-up)
  │         401 if signed out · 422 if the name is out of bounds
  │         saves → UserPublic (now with auth_provider)
  │
  └─ onSuccess: setQueryData(["current"], user)
       → avatar menu and the page update at once, toast "Name saved"

Read-only rows: email, sign-in method (Google | Email and password).
Log out: useLogout() → POST /auth/logout → /sign-in.

Tests: server/tests/test_settings.py (API).
```
