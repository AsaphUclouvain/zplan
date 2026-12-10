"""Which days a goal plans a session on, from its start date and its rhythm.

Every date is computed from the start date, never from the previous date
(see D30 in docs/DECISIONS.md). A monthly goal keeps the start's day number;
in a month that is too short it falls on that month's last day, and the next
month goes back to the start's day number.
"""

from calendar import monthrange
from datetime import date, timedelta
from typing import Optional

from app.schemas.goal import GoalFrequency

_DAY_STEP = {
    GoalFrequency.daily: 1,
    GoalFrequency.weekly: 7,
}


def add_months(start: date, months: int) -> date:
    """`start` moved `months` calendar months on, clamped to the month's last day.

    add_months(2027-01-31, 1) == 2027-02-28; add_months(2027-01-31, 2) == 2027-03-31.
    """
    index = start.month - 1 + months
    year, month = start.year + index // 12, index % 12 + 1
    return date(year, month, min(start.day, monthrange(year, month)[1]))


def occurrence_dates(
    start: date,
    deadline: date,
    frequency: GoalFrequency,
    frequency_value: Optional[int] = None,
) -> list[date]:
    """Every planned day d with start <= d <= deadline, in order.

    Pre: frequency is not irregular (those days are the user's own list);
    frequency_value >= 1 when frequency is n_days.
    """
    if frequency == GoalFrequency.irregular:
        raise ValueError("irregular goals use the dates the user picked")

    if frequency == GoalFrequency.monthly:
        nth = lambda n: add_months(start, n)  # noqa: E731
    else:
        step = frequency_value if frequency == GoalFrequency.n_days else _DAY_STEP[frequency]
        if not step or step < 1:
            raise ValueError("n_days needs a frequency_value of at least 1")
        nth = lambda n: start + timedelta(days=step * n)  # noqa: E731

    days: list[date] = []
    n = 0
    while (day := nth(n)) <= deadline:
        days.append(day)
        n += 1
    return days
