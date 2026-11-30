```
═══════════════════════════════════════════════════════════════
Flow — Axios cookie-based auth refresh interceptor
═══════════════════════════════════════════════════════════════

Client (axios instance, withCredentials: true)
  │
  ├─ any request → API
  │   (no Authorization header — access token lives in an
  │    httpOnly cookie, sent automatically by the browser)
  │
API
  ├─ Guard validates access-token cookie
  │   ├─ valid → 2xx response
  │   └─ expired/invalid → 401 Unauthorized
  │
Client — response interceptor (on error)
  │
  ├─ error.response?.status === 401
  │   AND !originalRequest._retry
  │   AND URL not in /auth/login, /auth/register, /auth/refresh
  │       (a 401 there is bad credentials, not an expired session)
  │   │
  │   ├─ NO  → reject(error), propagate to caller (React Query etc.)
  │   │
  │   └─ YES
  │       ├─ originalRequest._retry = true   ← each request retries once
  │       │
  │       ├─ refreshSession()
  │       │   ├─ refreshInFlight set → await the same promise
  │       │   │   (concurrent 401s share ONE /auth/refresh call)
  │       │   └─ else → POST {baseURL}/auth/refresh with refreshClient
  │       │       (bare axios instance, no interceptor → cannot loop)
  │       │       finally: refreshInFlight = null
  │       │
  │       ├─ 200 OK → Set-Cookie: access_token=...; HttpOnly
  │       │   └─ return client(originalRequest)
  │       │       (no header mutation — the browser re-sends the cookie)
  │       │
  │       └─ 401/403 (refresh token invalid/expired)
  │           └─ every waiting request rejects with the refresh error
  │               (no redirect yet: callers decide what to do)
  │
  └─ non-401 errors → Promise.reject(error) unchanged
```