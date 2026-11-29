# zplan

## Run with Docker

```sh
cp .env.example .env   # then set the secrets
docker compose --env-file server/.env up --build
```

- Client: http://localhost:3000
- API: http://localhost:8000 (docs at /docs, health at /api/v1/health)

Code in `client/` and `server/app/` is mounted, so edits reload without a rebuild.
Rebuild after changing dependencies: `docker compose up --build`.

Reset the database: `docker compose down -v`.

`server/docker-compose.yml` still starts only PostgreSQL and Redis for running
the server outside Docker. The two stacks use separate database volumes.
