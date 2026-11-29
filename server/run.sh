source .venv/bin/activate
sudo systemctl stop postgresql
sudo docker compose up -d
uv run python -m app.core.migrate
uv run uvicorn app.main:app --reload --timeout-graceful-shutdown 5
