"""Migrations run on a fresh database and adopt a database made before Alembic.

Each test gets its own throwaway database and runs the real entry point,
`python -m app.core.migrate`, in a subprocess pointed at it.
"""
import os
import subprocess
import sys
import uuid
from pathlib import Path

import psycopg2
import pytest
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlmodel import SQLModel

from app.core.database import _import_models

SERVER_DIR = Path(__file__).resolve().parents[1]
TEST_URL = make_url(os.environ["DATABASE_URL"])

USER_ID = "11111111-1111-1111-1111-111111111111"

# The notifications table as the first model created it (8c3f93c).
LEGACY_NOTIFICATIONS = """
CREATE TABLE notifications (
    id uuid PRIMARY KEY,
    event_id uuid NOT NULL REFERENCES events(id),
    user_id varchar(128) NOT NULL,
    channel varchar(32) NOT NULL,
    delivered_at timestamptz NOT NULL DEFAULT now(),
    detail jsonb
);
CREATE INDEX ix_notifications_user_id ON notifications (user_id);
CREATE INDEX ix_notifications_event_id ON notifications (event_id);
"""


def _admin(sql):
    """CREATE/DROP DATABASE can't run in a transaction, so use autocommit."""
    conn = psycopg2.connect(
        host=TEST_URL.host, port=TEST_URL.port, user=TEST_URL.username,
        password=TEST_URL.password, dbname="postgres",
    )
    conn.autocommit = True
    try:
        conn.cursor().execute(sql)
    finally:
        conn.close()


@pytest.fixture
def database():
    name = f"zplan_migrate_{uuid.uuid4().hex[:8]}"
    _admin(f'CREATE DATABASE "{name}"')
    yield TEST_URL.set(database=name)
    _admin(f'DROP DATABASE "{name}" WITH (FORCE)')


def _run(url, *args):
    env = {**os.environ, "DATABASE_URL": url.render_as_string(hide_password=False)}
    return subprocess.run(
        [sys.executable, *args], cwd=SERVER_DIR, env=env, capture_output=True, text=True,
    )


def _migrate(url):
    result = _run(url, "-m", "app.core.migrate")
    assert result.returncode == 0, result.stderr


def _assert_matches_models(url):
    result = _run(url, "-m", "alembic", "check")
    assert result.returncode == 0, result.stdout + result.stderr


def _query(url, sql):
    conn = psycopg2.connect(url.set(drivername="postgresql").render_as_string(hide_password=False))
    with conn, conn.cursor() as cur:
        cur.execute(sql)
        rows = cur.fetchall() if cur.description else None
    conn.close()
    return rows


def test_fresh_database_reaches_head(database):
    _migrate(database)
    _assert_matches_models(database)


def test_migrate_twice_is_harmless(database):
    _migrate(database)
    _migrate(database)
    _assert_matches_models(database)


def test_legacy_database_is_adopted(database):
    # Build the database the way create_all did before Alembic, with the old
    # notifications table and the old event types (create_all reuses the type).
    _query(database, "CREATE TYPE eventtype AS ENUM ('step', 'checkin', 'regular')")
    _import_models()
    engine = create_engine(database.set(drivername="postgresql"))
    tables = [t for name, t in SQLModel.metadata.tables.items() if name != "notifications"]
    SQLModel.metadata.create_all(engine, tables=tables)
    engine.dispose()
    _query(database, LEGACY_NOTIFICATIONS)
    _query(database, f"""
        INSERT INTO users VALUES ('{USER_ID}', 'old', 'old@test.dev', 'direct', NULL, current_date, current_date);
        INSERT INTO goals (id, user_id, description, start_date, deadline, frequency, min_session_duration, status, success_rate, created_at)
            VALUES ('22222222-2222-2222-2222-222222222222', '{USER_ID}', 'g', current_date, current_date + 30, 'daily', 30, 'active', 0, current_date);
        INSERT INTO work_sessions (id, user_id, goal_id, scheduled_date, status, success_rate)
            VALUES ('33333333-3333-3333-3333-333333333333', '{USER_ID}', '22222222-2222-2222-2222-222222222222', current_date, 'scheduled', 0);
        INSERT INTO events (id, user_id, ws_id, title, payload, due_at_utc, type, status, attempts)
            VALUES ('44444444-4444-4444-4444-444444444444', '{USER_ID}', '33333333-3333-3333-3333-333333333333', 't', '{{}}', now(), 'regular', 'sent', 1);
        INSERT INTO notifications (id, event_id, user_id, channel) VALUES
            (gen_random_uuid(), '44444444-4444-4444-4444-444444444444', '{USER_ID}', 'sse'),
            (gen_random_uuid(), '44444444-4444-4444-4444-444444444444', 'not-a-user', 'sse');
    """)

    _migrate(database)

    _assert_matches_models(database)
    assert _query(database, "SELECT version_num FROM alembic_version") == [("0004",)]
    assert _query(database, "SELECT type::text FROM events") == [("notification",)]
    # The row of a real user is kept; the one the foreign key can't accept is dropped.
    assert _query(database, "SELECT user_id::text, read_at FROM notifications") == [(USER_ID, None)]


def _event(id_, kind, type_, status):
    return (
        f"('{id_}', '{USER_ID}', '33333333-3333-3333-3333-333333333333', '{kind}', "
        f"'{{\"kind\": \"{kind}\"}}', now(), '{type_}', '{status}', 0)"
    )


def test_event_types_become_notification_and_queued_checkins_are_cancelled(database):
    result = _run(database, "-m", "alembic", "upgrade", "0002")
    assert result.returncode == 0, result.stderr
    sent, pending, promoted, claimed, start = (f"{d}{d}{d}{d}{d}{d}{d}{d}-0000-0000-0000-000000000000" for d in "56789")
    _query(database, f"""
        INSERT INTO users VALUES ('{USER_ID}', 'old', 'old@test.dev', 'direct', NULL, current_date, current_date);
        INSERT INTO goals (id, user_id, description, start_date, deadline, frequency, min_session_duration, status, success_rate, created_at)
            VALUES ('22222222-2222-2222-2222-222222222222', '{USER_ID}', 'g', current_date, current_date + 30, 'daily', 30, 'active', 0, current_date);
        INSERT INTO work_sessions (id, user_id, goal_id, scheduled_date, status, success_rate)
            VALUES ('33333333-3333-3333-3333-333333333333', '{USER_ID}', '22222222-2222-2222-2222-222222222222', current_date, 'scheduled', 0);
        INSERT INTO events (id, user_id, ws_id, title, payload, due_at_utc, type, status, attempts) VALUES
            {_event(sent, 'checkin', 'checkin', 'sent')},
            {_event(pending, 'checkin', 'checkin', 'pending')},
            {_event(promoted, 'checkin', 'checkin', 'promoted')},
            {_event(claimed, 'checkin', 'checkin', 'claimed')},
            {_event(start, 'start', 'step', 'pending')};
        INSERT INTO notifications (id, event_id, user_id, channel) VALUES (gen_random_uuid(), '{sent}', '{USER_ID}', 'sse');
    """)

    _migrate(database)

    _assert_matches_models(database)
    assert _query(database, "SELECT type::text, payload->>'kind', status::text FROM events ORDER BY id") == [
        ("notification", "checkin", "sent"),
        ("notification", "checkin", "cancelled"),
        ("notification", "checkin", "cancelled"),
        ("notification", "checkin", "cancelled"),
        ("notification", "start", "pending"),
    ]
    # The check-in already delivered keeps its notification in the history.
    assert _query(database, "SELECT event_id::text FROM notifications") == [(sent,)]
    assert _query(database, "SELECT array_agg(enumlabel::text) FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid WHERE typname = 'eventtype'") == [(["notification"],)]

    # Going back rebuilds the old types from the kind.
    result = _run(database, "-m", "alembic", "downgrade", "0002")
    assert result.returncode == 0, result.stderr
    assert _query(database, "SELECT type::text FROM events ORDER BY id") == [
        ("checkin",), ("checkin",), ("checkin",), ("checkin",), ("step",),
    ]
