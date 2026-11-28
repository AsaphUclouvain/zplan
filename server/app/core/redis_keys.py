def refresh_active(jti: str) -> str:
    return f"auth:refresh:active:{jti}"

def refresh_used(jti: str) -> str:
    return f"auth:refresh:used:{jti}"

def refresh_family(family_id: str) -> str:
    return f"auth:refresh:family:{family_id}"

def reminders() -> str:
    return "reminders"

def inflight() -> str:
    return "reminders:inflight"
