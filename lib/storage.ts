import type { ChecklistItem, Expense, ItineraryItem, SessionState, Travel } from "@/types/domain";

const SESSION_KEY = "wayfarer_session";
const TRAVELS_KEY = "wayfarer_travels";
const CHECKLIST_KEY = "wayfarer_checklist";
const EXPENSES_KEY = "wayfarer_expenses";
const ITINERARIES_KEY = "wayfarer_itineraries";

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, value: T) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage may be unavailable or exceed quota; keep in-memory state usable.
  }
}

function safeRemove(key: string) {
  if (typeof window === "undefined") {
    return;
  }
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Storage may be unavailable; ignore removal failures.
  }
}

export const storage = {
  getSession: () => {
    const stored = safeRead<unknown>(SESSION_KEY, null);
    if (
      !stored ||
      typeof stored !== "object" ||
      "accessToken" in stored ||
      "refreshToken" in stored ||
      !("expiresAtUtc" in stored) ||
      typeof stored.expiresAtUtc !== "string" ||
      !("traveller" in stored) ||
      !stored.traveller ||
      typeof stored.traveller !== "object" ||
      !("id" in stored.traveller) ||
      typeof stored.traveller.id !== "string" ||
      !("name" in stored.traveller) ||
      typeof stored.traveller.name !== "string"
    ) {
      safeRemove(SESSION_KEY);
      return null;
    }

    const session: SessionState = {
      expiresAtUtc: stored.expiresAtUtc,
      traveller: {
        id: stored.traveller.id,
        name: stored.traveller.name,
      },
    };
    safeWrite(SESSION_KEY, session);
    return session;
  },
  setSession: (session: SessionState | null) => {
    if (typeof window === "undefined") {
      return;
    }
    if (!session) {
      safeRemove(SESSION_KEY);
      return;
    }
    safeWrite(SESSION_KEY, session);
  },
  getTravels: () => safeRead<Travel[]>(TRAVELS_KEY, []),
  setTravels: (travels: Travel[]) => safeWrite(TRAVELS_KEY, travels),
  getChecklist: () => safeRead<ChecklistItem[]>(CHECKLIST_KEY, []),
  setChecklist: (items: ChecklistItem[]) => safeWrite(CHECKLIST_KEY, items),
  getExpenses: () => safeRead<Expense[]>(EXPENSES_KEY, []),
  setExpenses: (expenses: Expense[]) => safeWrite(EXPENSES_KEY, expenses),
  getItineraries: () => safeRead<ItineraryItem[]>(ITINERARIES_KEY, []),
  setItineraries: (items: ItineraryItem[]) => safeWrite(ITINERARIES_KEY, items),
};
