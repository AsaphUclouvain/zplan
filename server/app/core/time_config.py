from datetime import datetime, timezone

def utc_now():
    return datetime.now(timezone.utc)

def from_iso_to_date(date: str):
    return datetime.fromisoformat(date).date()