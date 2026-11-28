```text
═══════════════════════════════════════════════════════════════
Flow — Exécution d'une tâche Celery (send_checkin_reminder)
═══════════════════════════════════════════════════════════════

API
  │
  ├─ Une session de travail démarre
  │
  ├─ Planifie la première tâche Celery
  │
  └─ send_checkin_reminder.apply_async(
         args=[work_session_id, time_fraction],
         eta=next_checkpoint
     )
            │
            ▼

Broker (Redis)
  │
  ├─ Reçoit la tâche Celery
  │
  ├─ La conserve dans la file d'attente
  │
  └─ Attend que ETA soit atteint
            │
            ▼

Worker Celery
  │
  ├─ Surveille en permanence Redis
  │
  ├─ ETA atteint ?
  │    ├─ Non → attendre
  │    └─ Oui → récupérer la tâche
  │
  └─ Exécute send_checkin_reminder(work_session_id, time_fraction)
            │
            ▼

send_checkin_reminder()
  │
  ├─ Charger WorkSession depuis la base
  │
  ├─ Session inexistante ?
  │    └─ return
  │
  ├─ Status != active ?
  │    └─ return
  │
  ├─ Générer un token de check-in
  │
  ├─ Redis.publish(
  │      "user:{user_id}:notifications",
  │      {
  │         type="checkin_request",
  │         token
  │      }
  │   )
  │
  ├─ Calculer le prochain checkpoint
  │
  ├─ Fin de session atteinte ?
  │    ├─ Oui → arrêter
  │    └─ Non
  │
  └─ Programmer la prochaine tâche
        send_checkin_reminder.apply_async(
            args=[work_session_id, next_fraction],
            eta=next_checkpoint
        )
            │
            ▼

Redis Pub/Sub
  │
  ├─ Diffuse le message
  │    channel:
  │    user:{user_id}:notifications
  │
  └─ Tous les abonnés au channel reçoivent le message
            │
            ▼

Serveur WebSocket (FastAPI)
  │
  ├─ Abonné au channel Redis
  │
  ├─ Reçoit le message
  │
  └─ Envoie au navigateur via WebSocket
            │
            ▼

Client Web
  │
  ├─ Reçoit
  │
  └─ Affiche la demande de check-in à l'utilisateur
```

Le point clé est le suivant :

* **`@shared_task`** : déclare que la fonction est une tâche Celery.
* **`apply_async()`** : crée une instance de cette tâche et l'envoie dans Redis avec une date d'exécution (`eta`).
* **Redis (broker)** : stocke la tâche jusqu'au bon moment.
* **Worker Celery** : récupère la tâche lorsqu'elle est prête et exécute réellement la fonction.
* **Redis Pub/Sub** : est ensuite utilisé uniquement pour notifier le serveur WebSocket qu'un check-in doit être envoyé au client. Il s'agit d'un mécanisme différent du broker Celery, même s'ils utilisent tous les deux Redis.

book_slot()
  → WorkSession créé, status = scheduled
  → apply_async(notify_pre_start, eta = start_time - 10min)
  → t1 = apply_async(mark_in_progress, eta = start_time)
  → t2 = apply_async(mark_completed, eta = end_time)
  → stocker t1.id sur WorkSession (ex: start_task_id)

delete avant start_time
  → revoke(start_task_id) et revoke(mark_completed task_id aussi, sinon
     il tourne pour une session supprimée)
  → après start_time : suppression refusée

mark_in_progress()  [Celery]
  → status = in_progress
  → apply_async(send_checkin_reminder, eta = start_time + CHECKIN_INTERVAL)

send_checkin_reminder()  [auto-reprogrammée]
  → JWT check-in, publish, reprogramme jusqu'à end_time

mark_completed()  [Celery, à end_time]
  → status = completed