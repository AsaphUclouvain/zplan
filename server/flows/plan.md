# Planning a Time Slot

From the **Plan** page, click **Add Time Slot**.

The application displays the **Daily Backlog**, which contains all the activities scheduled for that day but not yet assigned to a specific time.

The user selects one of the activities from the backlog.

The selected activity is then assigned to the newly created time slot, making that period of the day dedicated exclusively to completing that activity.

# Upcoming feature

## Breaking Down the Work

Once the activity has been scheduled, the user can define the individual steps required to complete the session.

For example:

**Activity:** Study Mathematics

**Work Steps:**

1. Review Chapter 1 theory.
2. Solve exercises 1–10.
3. Correct mistakes.
4. Summarize key formulas.
5. Complete a short self-assessment quiz.

Breaking an activity into smaller steps makes each work session more focused, easier to follow, and allows the user to track progress throughout the session.


NB: right now this page focuses only on the current day. But later, we will expand to week, month and year.

═══════════════════════════════════════════════════════════════
Flow 4 — Scheduling
═══════════════════════════════════════════════════════════════
```
Client
  │
  ├─ POST /api/v1/schedule/slot/
  │     body: {
  │          work_session_id,
  │          day,
  │          start_time,
  │          end_time,
  │          detail
  │      }
  │
API
  │
  ├─ Guard require_authenticated_user
  │   ├─ valid JWT → continue
  │   └─ invalid/missing JWT → 401 Unauthorized
  │
  ├─ Validate input
  │   ├─ day >= now()
  │   ├─ start_time and end_time are valid (not overlaping)
  │   ├─ end_time > start_time
  │   ├─ slot is in the future
  │   └─ duration >= minimum_session_duration
  │
  ├─ Load work session by id
  │   └─ if not found or not pending → 404/400
  │
  ├─ Update work session
  │   ├─ description (Is set to the milestone or goal description)
  │   ├─ start_time = start_time
  │   ├─ end_time = end_time
  │   ├─ detail = detail
  │   └─ status = scheduled
  │
  ├─ Create reminder events every 20 minutes
  │
  └─ Response 200
      {
        "data": {
          "work_session": ...,
          "events": [...]
        }
      }

═══════════════════════════════════════════════════════════════
Flow 5 — rendering backlog
═══════════════════════════════════════════════════════════════

Client
  │
  ├─ get /api/v1/schedule/backlog?day=now()&page=x&limit=y
  │
  │   JWT access token
API
  ├─ Guard require_authenticated_user
  │   ├─ valid JWT → continue
  │   └─ invalid/missing JWT → 401 Unauthorized
  │
  ├─ Validate pagination params
  │   ├─ page >= 1
  │   └─ limit >= 1
  │
  ├─ Count pending backlog items
  │   └─ SELECT COUNT(*)
  │      FROM work_sessions w
  │      WHERE w.user_id = current_user.id
  │        AND w.scheduled_date = day
  │        AND w.status = 'pending'
  │
  ├─ Fetch backlog items
  │  day_work_session = SELECT w.id, w.status, w.min_session_duration, m.description, 
  │  m.target_date, g.description, g.deadline
  │  FROM goals g
  │  LEFT JOIN (
  │   SELECT goal_id, description, target_date,
  │   ROW_NUMBER() OVER(pARTITION BY goal_id ORDER BY target_date) rnk
  │   FROM milestones
  │   WHERE target_date > now()
  │  ) m
  │  ON g.id = m.goal_id AND rnk = 1
  │  JOIN WorkSession w
  │  ON g.id = w.goal_id
  │  WHERE w.scheduled_date = day AND w.status = ''
  │  ORDER BY m.target_date
  │  OFFSET offset
  │  LIMIT limit
  │
  │  
  │
  │
  │
  └─ Response 200
    {
       "data": day_work_session,
       "pagination": { "total": total, "page": page, "limit": limit }
    }


═══════════════════════════════════════════════════════════════
Flow 6 — rendering Plan data
═══════════════════════════════════════════════════════════════

Client
  │
  ├─ get /api/v1/schedule/daily?day=now()
  │
  │   JWT access token
API
  ├─ Guard require_authenticated_user
  │   ├─ valid JWT → continue
  │   └─ invalid/missing JWT → 401 Unauthorized
  │
  ├─ Validate pagination params
  │   ├─ day <= now()
  │
  │
  ├─ Fetch daily workSession per slot
  │   └─ day_work_session = SELECT w.id, w.status, w.min_session_duration, m.description, 
  │  m.target_date, g.description, g.deadline
  │  FROM goals g
  │  LEFT JOIN (
  │   SELECT goal_id, description, target_date,
  │   ROW_NUMBER() OVER(pARTITION BY goal_id ORDER BY target_date) rnk
  │   FROM milestones
  │   WHERE target_date > now()
  │  ) m
  │  ON g.id = m.goal_id AND rnk = 1
  │  JOIN WorkSession w
  │  ON g.id = w.goal_id
  │  WHERE w.scheduled_date = day AND w.status in ('in_progress', 'schduled')
  │  ORDER BY w.start_time
  │  
  │  
  └─ Response 200
    {
       "data": day_work_session,
    }



```

# Feature:

* L'utilsateur peut etendre ou reduire le slot d'une session de travail en cours.
* L'utilisateur peut supprimer le slot d'une session de travail en cours. annulant ainsi la planification.