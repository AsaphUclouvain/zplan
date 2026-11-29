# Z Plan server

## Database migrations

The schema is managed by Alembic (`alembic.ini`, `migrations/`).
The server never creates tables itself.

- `python -m app.core.migrate` brings the database to the latest revision.
  Docker Compose and `run.sh` run it before starting the API.
- A database created before Alembic (tables but no `alembic_version`) is
  adopted the first time: missing tables are created, it is stamped at the
  baseline `0001`, then upgraded. `0002` repairs the first `notifications`
  table (text `user_id`, no `read_at`).

After changing a model:

```
uv run alembic revision --autogenerate -m "what changed"
# read the generated file in migrations/versions/, then
uv run python -m app.core.migrate
```

`uv run alembic check` fails if the models and the migrations disagree.
