# Add Goal Flow

From the **Actions** page, click **Add Goal**.

The application asks the following questions.

---

## 1. What is your goal?

**Example**

> Pass my Math exam.

---

## 2. What is the start date?

**Example**

> 20/06/2026

---

## 3. What is the deadline?

**Example**

> 21/07/2026

---

## 4. How often do you want to work on this goal?

The user chooses one of the following options:

* Daily
* Weekly
* Monthly
* Every **N** days (custom interval)
* Irregular schedule (select exact dates)

---

## 5. What milestone do you want to achieve?

The application asks for progressively larger milestones depending on the duration of the goal.

### If `deadline - start_date > 365 days`

**What do you want to achieve within the next 365 days?**

Example:

> Finish the entire curriculum.

---

### If `deadline - start_date > 30 days`

**What do you want to achieve within the next 30 days?**

Example:

> Fully understand all the chapters.

---

### If `deadline - start_date > 7 days`

**What do you want to achieve within the next 7 days?**

Example:

> Complete all the exercises from Chapters 1 and 2.

---

## 5. Add customized milestone?

Example:

> milestone window: 2 days
  Complete 10 exercises of the Chapter 1

---

### If `deadline - start_date > 1 day`

**What do you want to achieve by tomorrow?**

Example:

> Fully understand Chapter 1.

---

## 6. How long will each work session last?

Example:

> 2 hours

---

# Automatic Scheduling

After the goal is created, the application automatically schedules work sessions according to the selected frequency.

The n-th session date is always counted from the **start date**, never from the previous session (`app/services/recurrence.py`, decision D30):

| Frequency | n-th session (n = 0, 1, 2, ...) |
|---|---|
| Daily | start + n days |
| Weekly | start + 7n days |
| Every N days | start + N·n days |
| Monthly | start + n calendar months, same day number; if the month is too short, its last day |
| Irregular | the dates the user picked |

Sessions stop at the deadline (the deadline itself is included).

Monthly examples:

```
start 10 Dec 2026 → 10 Dec, 10 Jan, 10 Feb, 10 Mar, 10 Apr   (gaps 31, 31, 28, 31 days)
start 31 Jan 2027 → 31 Jan, 28 Feb, 31 Mar, 30 Apr, 31 May   (the clamp to 28 Feb does not stick)
start 30 Jan 2028 → 30 Jan, 29 Feb, 30 Mar                   (leap year)
```

The add-goal form runs the same rule (`occurrenceDates` in `client/src/features/goals/recurrence.ts`, built on `addMonths` / `addDays` in `client/src/lib/dates.ts`) to check that each milestone has at least one session before it. For an irregular goal it uses only the picked dates, as the API does. Both sides are checked against the same cases in `shared/recurrence-cases.json` (server: `pytest tests/test_recurrence.py`; client: `npm run test:recurrence`), decision D32.

Each session is inserted into the corresponding **Daily Backlog**, provided there is enough remaining time available that day.

A **Daily Backlog** is the collection of work sessions that the user plans and organizes for a specific day.

---

# Goal Progress Display

On the **Goals** page, the application displays the most relevant upcoming milestone instead of always showing the final deadline.

Let:

```
elapsed = today - start_date
```

The displayed milestone follows these rules:

* If `elapsed < 7 days`, display the **7-day milestone**.
* Else if `7 ≤ elapsed < 30 days`, display the **30-day milestone**.
* Else if `30 ≤ elapsed < 365 days`, display the **365-day milestone**.
* Otherwise, display the **final goal (deadline milestone)**.

This ensures that users always focus on the next meaningful objective rather than a distant end goal, making long-term projects feel more manageable and actionable.


```
═══════════════════════════════════════════════════════════════
Flow 1 — Création d'un Goal
═══════════════════════════════════════════════════════════════

Client
  │
  ├─ POST /api/v1/goals
  │  {
  │    description,
  │    start_date,
  │    deadline,
  │    frequency,
  │    frequency_value,
  |    list_dates[] (for irregular frequency)
  │    min_session_duration,
  │    milestones[]
  │  }
  |    + JWT tokens
  |
  |
  │
API
  │
  ├─ Garde require_authenticated_user
  │   ├─ JWT valide → continuer
  │   └─ JWT absent/invalide → 401 Unauthorized
  │
  ├─ Validation Pydantic (schemas/goals.py)
  │   ├─ description non vide ?
  │   ├─ start_date valide ?
  │   ├─ deadline >= start_date ?
  │   ├─ frequency valide ?
  │   │   ├─ daily
  │   │   ├─ weekly
  │   │   ├─ monthly
  │   │   ├─ n_days
  │   │   └─ irregular
  │   └─ min_session_duration > 0 ?
  │
  ├─ Création Goal
  │   └─ INSERT INTO goals
  │       {
  │         user_id,
  │         description,
  │         start_date,
  │         deadline,
  │         frequency,
  │         frequency_value,
  │         min_session_duration
  │       }
  │
  ├─ Création Milestones
  │   └─ Pour chaque milestone fourni
  │       INSERT INTO milestones
  │       {
  │          goal_id,
  │          description,
  │          target_date,
  │       }
  │
  ├─ Génération des WorkSessions futures
  │   │
  │   ├─ Calcul des dates selon frequency
  │   │   ├─ daily → chaque jour
  │   │   ├─ weekly → chaque semaine
  │   │   ├─ monthly → même jour chaque mois, compté depuis start_date
  │   │   │            (dernier jour du mois si trop court, D30)
  │   │   ├─ n_days → tous les N jours
  │   │   └─ irregular → list_dates
  │   │
  │   └─ INSERT INTO work_sessions
  │       {
  │          goal_id,
  │          scheduled_date,
  │          min_duration,
  │          status="pending"
  │       }
  │
  │
  └─ Response 201
      {
        goal,
        milestones,
        generated_sessions
      }

═══════════════════════════════════════════════════════════════
Flow 2 — Rendering des goals
═══════════════════════════════════════════════════════════════

Client
  │
  ├─ get /api/v1/goals/?page=x&limit=y
  │
  │   JWT access token
  │
API
  │
  ├─ Garde require_authenticated_user
  │   ├─ JWT valide → continuer
  │   └─ JWT absent/invalide → 401 Unauthorized
  │
  │  offset = (page - 1) * limit
  │  total = SELECT COUNT(*) FROM goals WHERE user_id = user_id AND status in ('active', 'future')
  │  list_goals = []
  │
  ├─ if total > offset:  Requete des Goals
  │   └─ result = SELECT g.description,
  │        g.start_date,
  │        g.deadline,
  │        g.status,
  │        g.success_rate,
  │        m.description,
  │        m.target_date
  │        FROM goals g
  │        LEFT JOIN (
  │          SELECT description, target_date, goal_id
  │          ROW_NUMBER() OVER(partition by goal_id ORDER BY target_date) rnk
  │          FROM milestones
  │          WHERE target_date > now()
  │        ) m
  │        ON g.id = m.goal_id AND m.rnk = 1
  │        WHERE g.status in ('active', 'future')
  │        OFFSET offset
  │        LIMIT limit
  │
  │     for g_des, g_star, g_stat, g_dead, g_suc, m_des, m_tar in result:
  │       if m_des is None:
  │          list_goals.append((g_des, g_star, g_dead, g_stat, g_suc,))
  │       else:
  │          list_goals.append((m_des, g_star, m_tar, g_stat, g_suc))
  │
  └─ Response 200
    {
       "data": list_goals,
       "pagination": { "total": total, "page": page, "limit": limit }
     }
```


# Precision

* No need of timezone for simple date object as when the user create a new goal
* timezone is going to be used only at working session scheduling