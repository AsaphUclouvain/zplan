```
═══════════════════════════════════════════════════════════════
Flow — Server-side auth gate (no client flash)
═══════════════════════════════════════════════════════════════

Browser
  │
  ├─ GET /dashboard
  │   Cookie: access_token=<httpOnly JWT>
  │
Edge — middleware.ts  (runs before any route/page code)
  │
  ├─ matcher: config.matcher = ['/dashboard/:path*', ...]
  │
  ├─ read cookie: req.cookies.get('access_token')
  │   │
  │   ├─ MISSING
  │   │   └─ NextResponse.redirect('/login')
  │   │       └─ 307 sent immediately — page never renders,
  │   │           browser never receives protected HTML
  │   │
  │   └─ PRESENT (cheap check only — no DB, no crypto verify
  │       here if avoidable; Edge runtime is deliberately thin)
  │       └─ NextResponse.next() → continue to the route
  │
Server — app/dashboard/page.tsx  (React Server Component)
  │
  ├─ const cookieStore = cookies()          [next/headers]
  ├─ const token = cookieStore.get('access_token')
  │
  ├─ verify/introspect token
  │   (JWT signature+exp check, or call your
  │    /auth/me or Appwrite's account.get() equivalent)
  │   │
  │   ├─ invalid / expired
  │   │   └─ redirect('/login')             [next/navigation]
  │   │       └─ thrown during render → Next.js catches it,
  │   │           emits redirect BEFORE streaming any HTML
  │   │
  │   └─ valid
  │       └─ fetch user-scoped data (server-side, using
  │           the same cookie — no client roundtrip)
  │           │
  │           └─ render page with data already embedded
  │               in the first HTML sent to the browser
  │
Browser
  │
  └─ receives either:
       • final HTML for /login   (unauthorized case — no flash)
       • final HTML for /dashboard, fully hydrated with data
         (authorized case — no loading spinner, no useEffect)

═══════════════════════════════════════════════════════════════
Why two layers instead of one
═══════════════════════════════════════════════════════════════
middleware  → cheap, runs earliest, blocks the obvious case
              (no cookie at all) before any server compute
page/layout → does the real verification (signature, expiry,
              revocation) — middleware alone is not enough
              because a stale/tampered-but-present cookie
              would sail through a presence-only check
```