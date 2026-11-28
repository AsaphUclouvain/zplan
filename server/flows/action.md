# Page Actions

La page **Actions** affiche uniquement les actions **futures** de l'utilisateur sur un rayon de 7 jours.

Les actions déjà terminées, échouées ou passées ne sont pas affichées dans cette vue afin de garder l'attention sur ce qui reste à accomplir.

Chaque action future affiche :

* Le nom de l'action.
* La date et l'heure prévues.
* La durée de la session.
* Le statut actuel :

  * En attente.
  * En cours.
  * Planifiée.
  * Bloquée (si une dépendance existe).

L'action actuellement active est mise en évidence visuellement (par exemple avec une couleur jaune) afin que l'utilisateur identifie immédiatement la tâche en cours.

Exemple :

```
Actions acutelles et à venir

🟨 Math Exam Preparation
    Aujourd'hui - 14:00 → 16:00
    Status: In progress

📘 Read chapter 5
    Demain - 09:00 → 10:00
    Status: Scheduled

💻 Complete programming exercise
    23/07/2026 - 18:00 → 20:00
    Status: Scheduled
```

L'objectif de cette page est de montrer uniquement les engagements futurs afin de réduire la charge cognitive et permettre à l'utilisateur de se concentrer sur les prochaines actions importantes.

```
═══════════════════════════════════════════════════════════════
Flow 7 — rendering actions
═══════════════════════════════════════════════════════════════

Client
  │
  ├─ get /api/v1/schedule/actions?page=x&limit=y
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
  │
  ├─ Fetch upcoming actions
  │   └─ SELECT *
  │      FROM WorkSession
  │      WHERE user_id = current_user.id
  │      AND status in ('in_progress', 'scheduled')
  │      AND start_time < now() + interval '7 days'
  │      ORDER BY start_time
  │      OFFSET offset
  │      LIMIT limit
  │  
  │  
  │  
  │ 
  │  
  │
  │  
  │  
  └─ Response 200
    {
       "data": list_upcoming_work_session,
        "pagination": {
          "total": total,
          "page": page,
          "limit": limit
        }
    }

```