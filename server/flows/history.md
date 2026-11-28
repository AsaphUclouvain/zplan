# History Page

The **History** page contains the complete list of all past goals.

Each goal is displayed with:

- Goal name
- Start date
- End date / deadline
- Success percentage

## Success Percentage Calculation

The success rate is calculated using the number of successful days compared to the total number of days of the goal.

Formula:

```text
Success Rate = (Number of successful days / Total number of days) × 100
```

Example:

```
Goal:
Pass Math Exam

Duration:
30 days

Success rate:
(24 / 30) × 100 = 80%
```

The history allows users to review their past commitments, understand their consistency, and measure their ability to complete long-term objectives.

```
═══════════════════════════════════════════════════════════════
Flow 3 — Rendering history
═══════════════════════════════════════════════════════════════

Client
  │
  ├─ get /api/v1/history/?page=x&limit=y
  │
  │   JWT access token
  │
API
  │
  ├─ Garde require_authenticated_user
  │   ├─ JWT valide → continuer
  │   └─ JWT absent/invalide → 401 Unauthorized
  │  
  │   if page < 1 or limit < 1:
  │      return HTTPError()
  │
  │  offset = (page - 1) * limit
  │  total = SELECT COUNT(*) FROM goals WHERE user_id = user_id AND status = 'archived'
  │  history = []
  │
  ├─ if total > offset:  Requete des Goals
  │   └─ history = SELECT id,
  │        description,
  │        start_date,
  │        deadline,
  │        success_rate,
  │        FROM goals
  │        WHERE status = 'archived' AND user_id = user_id
  │        ORDER BY created_at
  │        OFFSET offset
  │        LIMIT limit
  │
  │
  └─ Response 200
    {
       "data": history,
       "pagination": { "total": total, "page": page, "limit": limit }
    }
```