/** A slot the current user owns and can drag/resize/delete. */
export interface Slot {
  id: string;
  start: string; // ISO datetime
  end: string; // ISO datetime
  description: string;
  detail: string | null;
  /** Days the slot may move to (YYYY-MM-DD); windowEnd null: no end. */
  windowStart?: string | null;
  windowEnd?: string | null;
  /** Confirmed: shown, no longer moved. */
  confirmed?: boolean;
  /** A standalone task (its page opens from the slot). */
  standalone?: boolean;
  /** The goal it belongs to, for its colour; null for a task. */
  goalId?: string | null;
}

/** A slot booked by someone else — shown, never editable. */
export interface ReservedSlot {
  id: string;
  start: string;
  end: string;
  description: string;
  detail: string | null;
}

export interface UnavailableRange {
  start: string;
  end: string;
  color: string;
}

export interface CreateSlotInput {
  start: string;
  end: string;
}

export interface UpdateSlotInput {
  id: string;
  start: string;
  end: string;
}
