"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { refreshToken as refreshTokenApi } from "@/lib/api/auth";
import { storage } from "@/lib/storage";
import type { ChecklistItem, Expense, ItineraryItem, SessionState, Travel } from "@/types/domain";

type AppContextValue = {
  ready: boolean;
  session: SessionState | null;
  travels: Travel[];
  checklist: ChecklistItem[];
  expenses: Expense[];
  itineraries: ItineraryItem[];
  setSession: (session: SessionState | null) => void;
  addTravel: (travel: Travel) => void;
  updateTravel: (travel: Travel) => void;
  deleteTravel: (id: string) => void;
  setTravels: (travels: Travel[]) => void;
  addChecklistItem: (item: ChecklistItem) => void;
  toggleChecklistItem: (id: string) => void;
  addExpense: (expense: Expense) => void;
  updateExpense: (expense: Expense) => void;
  deleteExpense: (id: string) => void;
  addItineraryItem: (item: ItineraryItem) => void;
  updateItineraryItem: (item: ItineraryItem) => void;
  swapItineraryItemOrder: (idA: string, idB: string) => void;
  deleteItineraryItem: (id: string) => void;
  setItinerariesForTravel: (travelId: string, items: ItineraryItem[]) => void;
  logout: () => void;
  /** Returns a valid access token, refreshing automatically if expired. Throws if not logged in or refresh fails. */
  getAccessToken: () => Promise<string>;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSessionState] = useState<SessionState | null>(null);
  const [travels, setTravels] = useState<Travel[]>([]);
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [itineraries, setItineraries] = useState<ItineraryItem[]>([]);

  // Keep a ref so getAccessToken always sees the latest session without being a useMemo dependency.
  // Updated synchronously during render (not in an effect) so children's effects always see the current value.
  const sessionRef = useRef(session);
  // eslint-disable-next-line react-hooks/refs
  sessionRef.current = session;
  const refreshPromiseRef = useRef<Promise<string> | null>(null);

  const router = useRouter();

  const getAccessToken = useCallback(async (): Promise<string> => {
    const s = sessionRef.current;
    if (!s) throw new Error("Not logged in.");

    const msUntilExpiry = new Date(s.expiresAtUtc).getTime() - Date.now();
    if (msUntilExpiry > 30_000) return s.accessToken;

    // Share a single in-flight refresh request across concurrent callers
    if (refreshPromiseRef.current) {
      return refreshPromiseRef.current;
    }

    const initiatingRefreshToken = s.refreshToken;

    const refreshPromise = (async () => {
      try {
        const result = await refreshTokenApi({ refreshToken: initiatingRefreshToken });

        // Guard against logout or session replacement while the refresh was in flight
        if (!sessionRef.current) {
          throw new Error("Not logged in.");
        }
        if (sessionRef.current.refreshToken !== initiatingRefreshToken) {
          return sessionRef.current.accessToken;
        }

        const next: SessionState = {
          accessToken: result.data.accessToken,
          refreshToken: result.data.refreshToken,
          expiresAtUtc: result.data.expiresAtUtc,
          traveller: sessionRef.current.traveller,
        };
        sessionRef.current = next;
        setSessionState(next);
        storage.setSession(next);
        return next.accessToken;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        if (message.toLowerCase().includes("invalid refresh token")) {
          if (sessionRef.current?.refreshToken === initiatingRefreshToken) {
            sessionRef.current = null;
            setSessionState(null);
            storage.setSession(null);
            router.replace("/login");
          }
          throw new Error("Not logged in.");
        }
        throw error;
      }
    })();

    refreshPromiseRef.current = refreshPromise;
    try {
      return await refreshPromise;
    } finally {
      if (refreshPromiseRef.current === refreshPromise) {
        refreshPromiseRef.current = null;
      }
    }
  }, [router]);

  useEffect(() => {
    setSessionState(storage.getSession());
    setTravels(storage.getTravels());
    setChecklist(storage.getChecklist());
    setExpenses(storage.getExpenses());
    setItineraries(storage.getItineraries());
    setReady(true);
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      ready,
      session,
      travels,
      checklist,
      expenses,
      itineraries,
      setSession: (nextSession) => {
        refreshPromiseRef.current = null;
        sessionRef.current = nextSession;
        setSessionState(nextSession);
        storage.setSession(nextSession);
      },
      addTravel: (travel) => {
        const next = [...travels, travel];
        setTravels(next);
        storage.setTravels(next);
      },
      updateTravel: (travel) => {
        const hasExisting = travels.some((t) => t.id === travel.id);
        const next = hasExisting
          ? travels.map((t) => (t.id === travel.id ? travel : t))
          : [...travels, travel];
        setTravels(next);
        storage.setTravels(next);
      },
      deleteTravel: (id) => {
        const next = travels.filter((t) => t.id !== id);
        setTravels(next);
        storage.setTravels(next);
        const nextIt = itineraries.filter((i) => i.travelId !== id);
        setItineraries(nextIt);
        storage.setItineraries(nextIt);
      },
      setTravels: (next) => {
        setTravels(next);
        storage.setTravels(next);
      },
      addChecklistItem: (item) => {
        const next = [...checklist, item];
        setChecklist(next);
        storage.setChecklist(next);
      },
      toggleChecklistItem: (id) => {
        const next = checklist.map((item) =>
          item.id === id ? { ...item, isChecked: !item.isChecked } : item,
        );
        setChecklist(next);
        storage.setChecklist(next);
      },
      addExpense: (expense) => {
        const next = [...expenses, expense];
        setExpenses(next);
        storage.setExpenses(next);
      },
      updateExpense: (expense) => {
        const next = expenses.map((e) => (e.id === expense.id ? expense : e));
        setExpenses(next);
        storage.setExpenses(next);
      },
      deleteExpense: (id) => {
        const next = expenses.filter((e) => e.id !== id);
        setExpenses(next);
        storage.setExpenses(next);
      },
      addItineraryItem: (item) => {
        const next = [...itineraries, item];
        setItineraries(next);
        storage.setItineraries(next);
      },
      updateItineraryItem: (item) => {
        const next = itineraries.map((i) => (i.id === item.id ? item : i));
        setItineraries(next);
        storage.setItineraries(next);
      },
      swapItineraryItemOrder: (idA, idB) => {
        setItineraries((prev) => {
          const a = prev.find((i) => i.id === idA);
          const b = prev.find((i) => i.id === idB);
          if (!a || !b || a.date !== b.date || a.travelId !== b.travelId) return prev;

          // Both timed: swap start/end times between items
          if (a.startTime && b.startTime) {
            const next = prev.map((i) => {
              if (i.id === idA) return { ...i, startTime: b.startTime, endTime: b.endTime };
              if (i.id === idB) return { ...i, startTime: a.startTime, endTime: a.endTime };
              return i;
            });
            storage.setItineraries(next);
            return next;
          }

          // Untimed: reorder by order field
          const sameDayItems = prev
            .filter((i) => i.travelId === a.travelId && i.date === a.date && !i.startTime)
            .sort((x, y) => x.order - y.order);

          // Remove dragged item, then insert at target position
          const without = sameDayItems.filter((i) => i.id !== idA);
          const targetIdx = without.findIndex((i) => i.id === idB);
          if (targetIdx === -1) return prev;

          // Always insert before the target so target moves down
          without.splice(targetIdx, 0, a);

          // Reassign orders sequentially
          const orderMap = new Map<string, number>();
          without.forEach((item, i) => orderMap.set(item.id, i + 1));

          const next = prev.map((i) => {
            const newOrder = orderMap.get(i.id);
            return newOrder !== undefined ? { ...i, order: newOrder } : i;
          });

          storage.setItineraries(next);
          return next;
        });
      },
      deleteItineraryItem: (id) => {
        const next = itineraries.filter((i) => i.id !== id);
        setItineraries(next);
        storage.setItineraries(next);
      },
      setItinerariesForTravel: (travelId, items) => {
        const next = [...itineraries.filter((i) => i.travelId !== travelId), ...items];
        setItineraries(next);
        storage.setItineraries(next);
      },
      logout: () => {
        refreshPromiseRef.current = null;
        sessionRef.current = null;
        setSessionState(null);
        storage.setSession(null);
      },
      getAccessToken,
    }),
    [session, travels, checklist, expenses, itineraries, ready, getAccessToken],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used within AppProvider.");
  }
  return context;
}
