"""Bring the database to the latest Alembic revision.

Run before the server starts: `python -m app.core.migrate`.

A database created before Alembic (by create_all) has tables but no
alembic_version. It is adopted once: missing tables are created, it is
stamped at the baseline, then upgraded like any other database.
"""
from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import inspect
from sqlmodel import SQLModel

from app.core.database import _import_models, sync_engine

ALEMBIC_INI = Path(__file__).resolve().parents[2] / "alembic.ini"
BASELINE = "0001"


def migrate() -> None:
    config = Config(str(ALEMBIC_INI))

    tables = inspect(sync_engine).get_table_names()
    if "users" in tables and "alembic_version" not in tables:
        _import_models()
        SQLModel.metadata.create_all(sync_engine)
        command.stamp(config, BASELINE)
    sync_engine.dispose()

    command.upgrade(config, "head")


if __name__ == "__main__":
    migrate()
