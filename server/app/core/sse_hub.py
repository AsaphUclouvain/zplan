import asyncio
import json
from collections import defaultdict

_hubs: dict[str, set[asyncio.Queue]] = defaultdict(set)


def connect(user_id: str) -> asyncio.Queue:
    q: asyncio.Queue = asyncio.Queue(maxsize=256)
    _hubs[user_id].add(q)
    return q


def disconnect(user_id: str, q: asyncio.Queue) -> None:
    _hubs[user_id].discard(q)
    if not _hubs[user_id]:
        _hubs.pop(user_id, None)


def active_connections(user_id: str) -> int:
    return len(_hubs.get(user_id, ()))


def connected_users() -> list[str]:
    return sorted(_hubs.keys())


def publish(user_id: str, payload: dict) -> int:
    delivered = 0
    for q in list(_hubs.get(user_id, ())):
        try:
            q.put_nowait(json.dumps(payload, default=str))
            delivered += 1
        except asyncio.QueueFull:
            # Slow consumer: drop rather than block the dispatch loop; the
            # notification is still persisted in Postgres as source of truth.
            pass
    return delivered
