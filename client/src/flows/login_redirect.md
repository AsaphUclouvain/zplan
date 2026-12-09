```
═══════════════════════════════════════════════════════════════
Flow — Back to the page you asked for, after signing in
═══════════════════════════════════════════════════════════════

Browser (signed out)
  │
  ├─ GET /goals/42?tab=steps
  │
proxy.ts  (Next 16 "proxy", was middleware.ts)
  │
  └─ copies the asked-for path into the header x-zplan-path
     (server components can't read their own URL)
  │
Server — page.tsx → requireUser()   [features/auth/require-user.ts]
  │
  ├─ getCurrent() → no user
  └─ redirect("/sign-in?continue=/goals/42?tab=steps")
  │
/sign-in page (server)
  │
  ├─ continuePath = safeContinuePath(?continue)   [lib/continue-path.ts]
  │     only "/..." paths of this site; never //host, \, /sign-in, /sign-up
  │     anything else → "/"
  │
  ├─ already signed in? → redirect(continuePath)   (same on /sign-up)
  │
  └─ render SignInCard(continuePath)
       │
       ├─ email + password
       │    POST /auth/login { email, password, continue_url }
       │    API: redirect_url = safe_continue_path(continue_url)
       │    client: router.replace(redirect_url)   ← replace: Back
       │                                            skips the form
       ├─ Google
       │    /api/v1/auth/google?continue_url=<path>
       │    → Google → callback → 302 to the same path
       │
       └─ "Sign up" links (card + top right) keep ?continue,
            so signing up also lands on the asked-for page

The same open-redirect rule runs twice: in the browser
(lib/continue-path.ts) and in the API (services/oauth.py
safe_continue_path). Tests: server/tests/test_login_redirect.py.
```
