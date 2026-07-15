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
  window.localStorage.setItem(key, JSON.stringify(value));
}

export const storage = {
  getSession: () => safeRead<SessionState | null>(SESSION_KEY, null),
  setSession: (session: SessionState | null) => {
    if (typeof window === "undefined") {
      return;
    }
    if (!session) {
      window.localStorage.removeItem(SESSION_KEY);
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
