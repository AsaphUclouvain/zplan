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
  │   AND request URL !== /auth/refresh   ← avoid refresh-loop
  │   │
  │   ├─ NO  → reject(error), propagate to caller (React Query etc.)
  │   │
  │   └─ YES
  │       │
  │       ├─ isRefreshing === true
  │       │   └─ push {resolve, reject} onto failedQueue
  │       │       └─ await queue slot
  │       │           ├─ resolved → return client(originalRequest)
  │       │           │             (cookie already refreshed by browser)
  │       │           └─ rejected → Promise.reject(err)
  │       │
  │       └─ isRefreshing === false
  │           ├─ originalRequest._retry = true
  │           ├─ isRefreshing = true
  │           │
  │           ├─ POST {baseURL}/auth/refresh
  │           │   { withCredentials: true }
  │           │   (separate/raw axios call — NOT `client` —
  │           │    to skip this interceptor)
  │           │   │
  │           │   ├─ 200 OK
  │           │   │   └─ Set-Cookie: access_token=...; HttpOnly
  │           │   │       (browser stores it — no token in JS)
  │           │   │
  │           │   └─ 401/403 (refresh token invalid/expired)
  │           │       └─ throw → catch block below
  │           │
  │           ├─ try:
  │           │   ├─ processQueue(null)      ← release queued reqs
  │           │   └─ return client(originalRequest)
  │           │       (no header mutation needed — cookie jar
  │           │        already updated by the browser)
  │           │
  │           ├─ catch (refreshError):
  │           │   ├─ processQueue(refreshError)
  │           │   ├─ clear any client-side auth state
  │           │   ├─ optional: redirect to /login
  │           │   └─ return Promise.reject(refreshError)
  │           │
  │           └─ finally:
  │               └─ isRefreshing = false
  │
  └─ non-401 errors → Promise.reject(error) unchanged
```