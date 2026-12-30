"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { AuthGuard } from "@/components/auth-guard";
import { useApp } from "@/components/app-provider";
import { mapResponseToTravel } from "@/lib/travel-mapper";
import { useApi } from "@/lib/use-api";
import { toDateInputValue } from "@/lib/format";
import { requestGoogleAccessToken } from "@/lib/google";
import { Search } from "lucide-react";
import Link from "next/link";
import type { Travel, AdultMember, ChildMember, ConfigCurrency, FlightInfo, GoogleCalendarEvent, TravelResponse, Traveller } from "@/types/domain";

// Module-level cache — survives StrictMode double-mount, shared across instances
let _currenciesCache: ConfigCurrency[] | null = null;
let _currenciesPromise: Promise<ConfigCurrency[]> | null = null;

// ── helpers ──────────────────────────────────────────────────────────────────

function resizeAdults(count: number, current: Array<AdultMember>, defaultName = "", defaultTravellerId = ""): Array<AdultMember> {
  return Array.from({ length: count }).map((_, i) => {
    if (current[i]) return current[i];
    return { id: "", 
      name: i === 0 ? defaultName : "", 
      travellerId: i === 0 ? defaultTravellerId : "", 
      isPayer: true };
  });
}

function resizeChildren(count: number, current: Array<ChildMember>): Array<ChildMember> {
  return Array.from({ length: count }).map((_, i) => current[i] ?? { id: "", name: "", age: 6, isPayer: false });
}

function toDateString(value?: string): string {
  if (!value) return "";
  return value.slice(0, 10);
}
function toDateTimeString(value?: string): string {
  if (!value) return "";
  return value.slice(0, 16);
}

function isValidDateInput(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  return !Number.isNaN(date.getTime()) && toDateInputValue(date) === value;
}

// ── component ─────────────────────────────────────────────────────────────────

type Props = {
  mode: "new" | "edit";
  travelId?: string;
  initialTravel?: Travel;
  onSave?: () => void;
  compact?: boolean;
};

export function TravelForm({ mode, travelId, initialTravel, onSave, compact }: Props) {
  const router = useRouter();
  const { session, travels, addTravel, updateTravel } = useApp();
  const apiHook = useApi();

  const [serverTravel, setServerTravel] = useState<TravelResponse | null>(null);
  const [hasLoadedTravel, setHasLoadedTravel] = useState(false);
  const [hasAttemptedTravelLoad, setHasAttemptedTravelLoad] = useState(false);
  const [isLoadingTravel, setIsLoadingTravel] = useState(false);
  const [forceApiReload, setForceApiReload] = useState(false);

  // ── basic fields ─────────────────────────────────────────────────────────
  const [title, setTitle] = useState("");
  const [destination, setDestination] = useState("");
  const [startDate, setStartDate] = useState(toDateInputValue(new Date()));
  const [endDate, setEndDate] = useState(toDateInputValue(new Date()));

  // ── members ──────────────────────────────────────────────────────────────
  const [adultCount, setAdultCount] = useState(1);
  const [adults, setAdults] = useState<Array<AdultMember>>([]);

  const [childCount, setChildCount] = useState(0);
  const [children, setChildren] = useState<Array<ChildMember>>([]);

  // ── flights ──────────────────────────────────────────────────────────────
  const [flights, setFlights] = useState<FlightInfo[]>([]);

  // ── currency ─────────────────────────────────────────────────────────────
  const [consumptionCurrencyCode, setConsumptionCurrencyCode] = useState("TWD");
  const [consumptionCurrencyQuery, setConsumptionCurrencyQuery] = useState("TWD");
  const [consumptionCurrencyOpen, setConsumptionCurrencyOpen] = useState(false);
  const consumptionCurrencyRef = useRef<HTMLDivElement>(null);

  const [settlementCurrencyCode, setSettlementCurrencyCode] = useState("TWD");
  const [settlementCurrencyQuery, setSettlementCurrencyQuery] = useState("TWD");
  const [settlementCurrencyOpen, setSettlementCurrencyOpen] = useState(false);
  const settlementCurrencyRef = useRef<HTMLDivElement>(null);

  const [currencies, setCurrencies] = useState<ConfigCurrency[]>([]);
  const [showFriendDropdown, setShowFriendDropdown] = useState(false);
  const filteredConsumptionCurrencies = useMemo(() => {
    const q = consumptionCurrencyQuery.trim().toLowerCase();
    if (!q) return currencies;
    return currencies.filter(
      (c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q),
    );
  }, [currencies, consumptionCurrencyQuery]);

  const filteredSettlementCurrencies = useMemo(() => {
    const q = settlementCurrencyQuery.trim().toLowerCase();
    if (!q) return currencies;
    return currencies.filter(
      (c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q),
    );
  }, [currencies, settlementCurrencyQuery]);


  useEffect(() => {
    if (!session) return; // wait until session is available
    if (_currenciesCache) { setCurrencies(_currenciesCache); return; }
    let cancelled = false;
    if (!_currenciesPromise) {
      _currenciesPromise = apiHook.fetchCurrencies()
        .then((res) => { _currenciesCache = res.data; return res.data; })
        .catch(() => { _currenciesPromise = null; return [] as ConfigCurrency[]; });
    }
    _currenciesPromise.then((data) => { if (!cancelled) setCurrencies(data); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!session]);

  useEffect(() => {
    if (mode !== "edit" || !travelId || hasLoadedTravel) return;

    // Use caller-supplied travel data (inline edit) to avoid an API call and token-refresh loops.
    // When forceApiReload is true, skip seed and fetch latest from server.
    const seed = !forceApiReload
      ? (initialTravel ?? (compact ? travels.find((t) => t.id === travelId) : undefined))
      : undefined;
    if (seed) {
      setTitle(seed.title);
      setDestination(seed.destination ?? "");
      setStartDate(seed.startDate || toDateInputValue(new Date()));
      setEndDate(seed.endDate || toDateInputValue(new Date()));
      setAdultCount(seed.adults.length);
      setAdults(seed.adults);
      setChildCount(seed.children.length);
      setChildren(seed.children);
      setFlights(seed.flights);
      setConsumptionCurrencyCode(seed.consumptionCurrencyCode ?? "TWD");
      setConsumptionCurrencyQuery(seed.consumptionCurrencyCode ?? "TWD");
      setSettlementCurrencyCode(seed.settlementCurrencyCode ?? "TWD");
      setSettlementCurrencyQuery(seed.settlementCurrencyCode ?? "TWD");
      setHasLoadedTravel(true);
      setHasAttemptedTravelLoad(true);
      return;
    }

    if (!session) return;
    let cancelled = false;
    setIsLoadingTravel(true);

    apiHook.getTravel(travelId, { force: forceApiReload })
      .then((res) => {
        if (!cancelled) {
          setServerTravel(res.data);
          setForceApiReload(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "讀取旅程失敗");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingTravel(false);
          setHasAttemptedTravelLoad(true);
        }
      });

    return () => { cancelled = true; };
  }, [apiHook, compact, forceApiReload, hasLoadedTravel, initialTravel, mode, session, travels, travelId]);

  const reloadTravelFromServer = () => {
    if (mode !== "edit" || !travelId || isLoadingTravel) return;
    setError("");
    setServerTravel(null);
    setHasLoadedTravel(false);
    setHasAttemptedTravelLoad(false);
    setForceApiReload(true);
  };

  useEffect(() => {
    if (hasLoadedTravel) return;
    if (!serverTravel) return;

    const travel = mapResponseToTravel(serverTravel);
    setTitle(travel.title);
    setDestination(travel.destination);
    setStartDate(travel.startDate || toDateInputValue(new Date()));
    setEndDate(travel.endDate || toDateInputValue(new Date()));
    setAdultCount(travel.adults.length);
    setAdults(travel.adults);
    setChildCount(travel.children.length);
    setChildren(travel.children);
    setFlights(travel.flights);
    setConsumptionCurrencyCode(travel.consumptionCurrencyCode ?? "TWD");
    setConsumptionCurrencyQuery(travel.consumptionCurrencyCode ?? "TWD");
    setSettlementCurrencyCode(travel.settlementCurrencyCode ?? "TWD");
    setSettlementCurrencyQuery(travel.settlementCurrencyCode ?? "TWD");
    setHasLoadedTravel(true);
  }, [hasLoadedTravel, serverTravel]);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (consumptionCurrencyRef.current && !consumptionCurrencyRef.current.contains(e.target as Node)) {
        setConsumptionCurrencyOpen(false);
      }
      if (settlementCurrencyRef.current && !settlementCurrencyRef.current.contains(e.target as Node)) {
        setSettlementCurrencyOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  // ── IATA lookup ──────────────────────────────────────────────────────────
  const [iataNames, setIataNames] = useState<Record<string, string>>({});
  const iataLookupCache = useRef<Record<string, boolean>>({});

  const lookupIataName = async (code: string) => {
    const upper = code.trim().toUpperCase();
    if (!upper || upper.length > 3 || iataLookupCache.current[upper]) return;
    iataLookupCache.current[upper] = true;
    try {
      const result = await apiHook.fetchIataInfo(upper);
      if (result.data?.name) {
        setIataNames((prev) => ({ ...prev, [upper]: result.data.name! }));
      }
    } catch {
      // ignore lookup failures
    }
  };

  // ── Google Calendar import ───────────────────────────────────────────────
  const [busyImport, setBusyImport] = useState(false);
  const [busySubmit, setBusySubmit] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [friendError, setFriendError] = useState("");
  const [importCandidates, setImportCandidates] = useState<GoogleCalendarEvent[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [friends, setFriends] = useState<Traveller[]>([]);
  const [busyFriends, setBusyFriends] = useState(false);
  const [isFriendModalOpen, setIsFriendModalOpen] = useState(false);
  const [friendEmailQuery, setFriendEmailQuery] = useState("");
  const [friendTargetAdultIndex, setFriendTargetAdultIndex] = useState<number | null>(null);
  const [selectedFriendId, setSelectedFriendId] = useState("");
  const [selectedFriend, setSelectedFriend] = useState<Traveller | null>(null);

  useEffect(() => {
    if (!hasLoadedTravel && mode === "edit") return;
    setAdults((prev) => resizeAdults(
      adultCount, 
      prev, 
      mode === "new" ? session?.traveller.name ?? "" : "", 
      mode === "new" ? session?.traveller.id ?? "" : ""));
  }, [adultCount, hasLoadedTravel, mode, session?.traveller.name, session?.traveller.id]);

  useEffect(() => {
    if (!hasLoadedTravel && mode === "edit") return;
    setChildren((prev) => resizeChildren(childCount, prev));
  }, [childCount, hasLoadedTravel, mode]);

  const canSubmit = useMemo(() => {
    if (!title || !destination || !startDate || !endDate) return false;
    if (!isValidDateInput(startDate) || !isValidDateInput(endDate)) return false;
    if (endDate < startDate) return false;
    if (adults.some((a) => !a.name.trim())) return false;
    if (children.some((c) => !c.name.trim() || c.age < 0 || c.age > 18)) return false;
    return true;
  }, [adults, children, destination, endDate, startDate, title]);

  const filteredFriends = useMemo(() => {
    const query = friendEmailQuery.trim().toLowerCase();
    if (!query) return friends;
    return friends.filter((f) => {
      const email = (f.email ?? "").toLowerCase();
      const name = f.name.toLowerCase();
      return email.includes(query) || name.includes(query);
    });
  }, [friendEmailQuery, friends]);

  const openFriendModal = async (index: number) => {
    setFriendTargetAdultIndex(index);
    setFriendEmailQuery("");
    setFriendError("");
    setApiSearchError("");
    setApiSearchResult(null);
    setSelectedFriend(null);
    setSelectedFriendId(adults[index]?.travellerId ?? "");
    setIsFriendModalOpen(true);

    if (friends.length > 0) return;
    setBusyFriends(true);
    try {
      const result = await apiHook.getMyFriends();
      setFriends(result.data);
    } catch (err) {
      if (err instanceof Error && err.message === "Not logged in.") { router.replace("/login"); return; }
      setFriendError(err instanceof Error ? err.message : "讀取好友清單失敗");
    } finally {
      setBusyFriends(false);
    }
  };

  const bindSelectedFriend = () => {
    if (friendTargetAdultIndex === null || !selectedFriendId) return;
    const friend = selectedFriend?.id === selectedFriendId
      ? selectedFriend
      : friends.find((f) => f.id === selectedFriendId);
    if (!friend) return;

    setAdults((prev) => {
      const next = [...prev];
      next[friendTargetAdultIndex] = {
        ...next[friendTargetAdultIndex],
        name: friend.name,
        travellerId: friend.id,
      };
      return next;
    });
    setSelectedFriend(null);
    setApiSearchResult(null);
    setApiSearchError("");
    setIsFriendModalOpen(false);
  };

  const unbindFriend = (index: number) => {
    setAdults((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], travellerId: "" };
      return next;
    });
  };

  const [apiSearchBusy, setApiSearchBusy] = useState(false);
  const [apiSearchError, setApiSearchError] = useState("");
  const [apiSearchResult, setApiSearchResult] = useState<Traveller | null>(null);

  const handleSearchByApi = async () => {
    const query = friendEmailQuery.trim();
    if (!query) return;

    setApiSearchBusy(true);
    setApiSearchError("");
    setApiSearchResult(null);

    try {
      const res = await apiHook.getTravellerByEmail(query);
      if(res.message != "") {
        setApiSearchError(res.message);
        return;
      }
      setApiSearchResult(res.data);
    } catch (err) {
      setApiSearchError(err instanceof Error ? err.message : "查詢帳號時發生錯誤");
    } finally {
      setApiSearchBusy(false);
    }
  };

  const importFromGoogleCalendar = async () => {
    if (!session) return;
    const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ?? "";
    if (!clientId) { setError("尚未設定 NEXT_PUBLIC_GOOGLE_CLIENT_ID。"); return; }
    setError(""); setMessage(""); setBusyImport(true);
    try {
      const googleAccessToken = await requestGoogleAccessToken(clientId);
      const now = new Date();
      const nextYear = new Date();
      nextYear.setFullYear(now.getFullYear() + 1);
      const result = await apiHook.fetchGoogleCalendarEvents({
        googleAccessToken,
        timeMin: now.toISOString(),
        timeMax: nextYear.toISOString(),
      });
      const candidates = result.data.filter((event) => {
        const haystack = `${event.title || ""} ${event.description || ""}`.toLowerCase();
        return /(flight|airport|airlines|航班|機場|飛機|航空)/.test(haystack);
      });
      if (candidates.length === 0) { setMessage("未在 Google Calendar 中找到航班相關事件。"); return; }
      setImportCandidates(candidates);
      setSelectedIds(new Set(candidates.map((e) => e.googleEventId ?? e.title ?? "")));
    } catch (err) {
      if (err instanceof Error && err.message === "Not logged in.") { router.replace("/login"); return; }
      setError(err instanceof Error ? err.message : "Google Calendar 匯入失敗");
    } finally {
      setBusyImport(false);
    }
  };

  const confirmImport = () => {
    const selected = importCandidates.filter((e) => selectedIds.has(e.googleEventId ?? e.title ?? ""));
    const mappedFlights: FlightInfo[] = selected.map((event, index) => ({
      flightNumber: event.title || `Flight ${index + 1}`,
      airline: "",
      departureAirport: "",
      arrivalAirport: "",
      departureTime: event.startTime || "",
      arrivalTime: event.endTime || "",
      direction: index === 0 ? "Outbound" : "Return",
    }));
    setFlights(mappedFlights);
    const sortedDates = selected
      .flatMap((e) => [e.startTime, e.endTime])
      .filter((v): v is string => Boolean(v))
      .sort((a, b) => new Date(a).getTime() - new Date(b).getTime());
    if (sortedDates.length > 0) {
      setStartDate(toDateString(sortedDates[0]));
      setEndDate(toDateString(sortedDates[sortedDates.length - 1]));
    }
    const firstLocation = selected.find((e) => e.location)?.location;
    if (firstLocation && !destination) setDestination(firstLocation);
    setMessage(`已匯入 ${mappedFlights.length} 筆航班資訊，請再確認細節。`);
    setImportCandidates([]);
    setSelectedIds(new Set());
  };

  const friendInputRef = useRef<HTMLInputElement>(null);
  const [dropdownRect, setDropdownRect] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);

  const updateDropdownPosition = () => {
    if (!friendInputRef.current) {
      setDropdownRect(null);
      return;
    }

    const rect = friendInputRef.current.getBoundingClientRect();
    const viewportPadding = 16;
    const availableHeight = window.innerHeight - rect.bottom - viewportPadding;

    setDropdownRect({
      top: rect.bottom + 6,
      left: rect.left,
      width: rect.width,
      maxHeight: Math.max(160, Math.min(320, availableHeight)),
    });
  };

  useEffect(() => {
    if (!isFriendModalOpen || !showFriendDropdown || busyFriends || friendEmailQuery.trim().length === 0) {
      setDropdownRect(null);
      return;
    }

    updateDropdownPosition();

    const handleViewportChange = () => updateDropdownPosition();
    window.addEventListener("resize", handleViewportChange);
    document.addEventListener("scroll", handleViewportChange, true);

    return () => {
      window.removeEventListener("resize", handleViewportChange);
      document.removeEventListener("scroll", handleViewportChange, true);
    };
  }, [busyFriends, friendEmailQuery, isFriendModalOpen, showFriendDropdown]);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!isValidDateInput(startDate) || !isValidDateInput(endDate)) {
      setError("請輸入有效日期，格式為 YYYY-MM-DD。");
      return;
    }
    if (endDate < startDate) {
      setError("結束日不能早於起始日。");
      return;
    }
    if (!canSubmit) { setError("請完整填寫必要欄位。"); return; }
    setError("");
    setBusySubmit(true);
    try {
      const payload = {
        title,
        destination: destination || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        consumptionCurrencyCode,
        settlementCurrencyCode,
        flights: flights.map((f) => ({
          flightNumber: f.flightNumber || undefined,
          departureAirport: f.departureAirport || undefined,
          arrivalAirport: f.arrivalAirport || undefined,
          departureAt: f.departureTime || undefined,
          arrivalAt: f.arrivalTime || undefined,
          direction: f.direction,
        })),
        members: [
          ...adults.map((a) => ({ ...(a.id && { id: a.id }), name: a.name.trim(), travellerId: a.travellerId == "" ? undefined : a.travellerId, memberType: "Adult" as const, isPayer: a.isPayer })),
          ...children.map((c) => ({ ...(c.id && { id: c.id }), name: c.name.trim(), memberType: "Child" as const, age: c.age, isPayer: c.isPayer ?? false })),
        ],
      };
      if (mode === "new") {
        const result = await apiHook.createTravel(payload);
        addTravel(mapResponseToTravel(result.data));
      } else {
        const result = await apiHook.updateTravel(travelId!, payload);
        updateTravel(mapResponseToTravel(result.data));
      }
      if (onSave) { onSave(); } else { router.push("/dashboard"); }
    } catch (err) {
      if (err instanceof Error && err.message === "Not logged in.") { router.replace("/login"); return; }
      setError(err instanceof Error ? err.message : mode === "new" ? "建立旅程失敗，請稍後再試。" : "儲存旅程失敗，請稍後再試。");
    } finally {
      setBusySubmit(false);
    }
  };

  if (mode === "edit" && isLoadingTravel) {
    const node = <p className="text-muted">載入旅程中，請稍候...</p>;
    return compact ? node : <AuthGuard><section>{node}</section></AuthGuard>;
  }

  if (mode === "edit" && !isLoadingTravel && hasAttemptedTravelLoad && !serverTravel && !hasLoadedTravel && !error) {
    const node = <p className="text-muted">此旅程不存在或已被刪除。</p>;
    return compact ? node : <AuthGuard><section>{node}</section></AuthGuard>;
  }

  const formContent = (
    <>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.75rem", flexWrap: "wrap" }}>
        <h1 className="section-title" style={{ margin: 0 }}>{mode === "new" ? "新增旅程" : "編輯旅程"}</h1>
        {mode === "edit" ? (
          <button
            type="button"
            className="ghost-btn"
            onClick={reloadTravelFromServer}
            disabled={isLoadingTravel}
          >
            {isLoadingTravel ? "重新讀取中..." : "重新抓取最新資料"}
          </button>
        ) : null}
      </div>

        <button className="ghost-btn" type="button" onClick={importFromGoogleCalendar} disabled={busyImport}>
          {busyImport ? "匯入中..." : "透過 Google Calendar 匯入航班資訊"}
        </button>
        {message ? <p className="ok mt">{message}</p> : null}
        {error ? <p className="warn mt">{error}</p> : null}

        {importCandidates.length > 0 ? (
          <div className="panel mt">
            <h3>選擇要匯入的航班事件</h3>
            <p className="text-muted">
              從 Google Calendar 找到 {importCandidates.length} 筆可能的航班事件，請勾選要匯入的項目：
            </p>
            <div className="import-candidate-grid mt">
              {importCandidates.map((event) => {
                const key = event.googleEventId ?? event.title ?? "";
                const selected = selectedIds.has(key);
                return (
                  <button
                    key={key}
                    type="button"
                    className={`import-candidate-btn${selected ? " selected" : ""}`}
                    onClick={() => {
                      setSelectedIds((prev) => {
                        const next = new Set(prev);
                        if (next.has(key)) { next.delete(key); } else { next.add(key); }
                        return next;
                      });
                    }}
                  >
                    <span className="import-candidate-check">{selected ? "✓" : ""}</span>
                    <span className="import-candidate-body">
                      <strong>{event.title}</strong>
                      {event.startTime ? (
                        <span className="text-muted">
                          {new Date(event.startTime).toLocaleString("zh-TW", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })}
                          {event.endTime ? ` → ${new Date(event.endTime).toLocaleString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false })}` : ""}
                        </span>
                      ) : null}
                      {event.location ? <span className="text-muted">{event.location}</span> : null}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="row mt">
              <button type="button" className="cta-btn" onClick={confirmImport} disabled={selectedIds.size === 0}>
                確認匯入 {selectedIds.size > 0 ? `(${selectedIds.size} 筆)` : ""}
              </button>
              <button type="button" className="ghost-btn" onClick={() => { setImportCandidates([]); setSelectedIds(new Set()); }}>
                取消
              </button>
            </div>
          </div>
        ) : null}

        <form onSubmit={onSubmit} style={{ display: "flex", flexDirection: "column", gap: "1.25rem", marginTop: "1.25rem" }}>
          <div className="panel">
            <h3>基本資料</h3>
            <div className="row">
              <div>
                <label className="label">旅程名稱</label>
                <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <div>
                <label className="label">目的地</label>
                <input className="input" value={destination} onChange={(e) => setDestination(e.target.value)} required />
              </div>
            </div>

            <div className="row mt">
              <div>
                <label className="label">起始日</label>
                <input
                  className="input"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="label">結束日</label>
                <input
                  className="input"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="row mt">
              <div ref={consumptionCurrencyRef} style={{ position: "relative" }}>
                <label className="label">消費貨幣</label>
                <input
                  className="input"
                  placeholder="輸入貨幣代碼或名稱（如 TWD、EUR）"
                  value={consumptionCurrencyQuery}
                  autoComplete="off"
                  onFocus={() => setConsumptionCurrencyOpen(true)}
                  onChange={(e) => {
                    setConsumptionCurrencyQuery(e.target.value);
                    setConsumptionCurrencyOpen(true);
                  }}
                />
                {consumptionCurrencyCode ? (
                  <p className="text-muted" style={{ fontSize: "0.78rem", marginTop: "0.25rem" }}>
                    {consumptionCurrencyCode}{currencies.find((c) => c.code === consumptionCurrencyCode)?.name ? ` — ${currencies.find((c) => c.code === consumptionCurrencyCode)!.name}` : ""}
                  </p>
                ) : null}
                {consumptionCurrencyOpen && filteredConsumptionCurrencies.length > 0 ? (
                  <ul
                    style={{
                      position: "absolute",
                      zIndex: 50,
                      background: "var(--bg-card-hover)",
                      border: "1px solid var(--border-strong)",
                      borderRadius: "0.5rem",
                      marginTop: "0.25rem",
                      padding: "0.25rem 0",
                      width: "100%",
                      maxHeight: "14rem",
                      overflowY: "auto",
                      listStyle: "none",
                      boxShadow: "var(--shadow-md)",
                    }}
                  >
                    {filteredConsumptionCurrencies.map((c) => (
                      <li
                        key={c.code}
                        style={{
                          padding: "0.45rem 0.85rem",
                          cursor: "pointer",
                          fontSize: "0.88rem",
                          background: c.code === consumptionCurrencyCode ? "var(--primary-light)" : "var(--bg-card-hover)",
                        }}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setConsumptionCurrencyCode(c.code);
                          setConsumptionCurrencyQuery(c.code);
                          setConsumptionCurrencyOpen(false);
                        }}
                      >
                        <strong>{c.code}</strong>
                        {c.symbol ? ` (${c.symbol})` : ""} &mdash; {c.name}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
              <div ref={settlementCurrencyRef} style={{ position: "relative" }}>
                <label className="label">結算貨幣</label>
                <input
                  className="input"
                  placeholder="輸入貨幣代碼或名稱（如 TWD、EUR）"
                  value={settlementCurrencyQuery}
                  autoComplete="off"
                  onFocus={() => setSettlementCurrencyOpen(true)}
                  onChange={(e) => {
                    setSettlementCurrencyQuery(e.target.value);
                    setSettlementCurrencyOpen(true);
                  }}
                />
                {settlementCurrencyCode ? (
                  <p className="text-muted" style={{ fontSize: "0.78rem", marginTop: "0.25rem" }}>
                    {settlementCurrencyCode}{currencies.find((c) => c.code === settlementCurrencyCode)?.name ? ` — ${currencies.find((c) => c.code === settlementCurrencyCode)!.name}` : ""}
                  </p>
                ) : null}
                {settlementCurrencyOpen && filteredSettlementCurrencies.length > 0 ? (
                  <ul
                    style={{
                      position: "absolute",
                      zIndex: 50,
                      background: "var(--bg-card-hover)",
                      border: "1px solid var(--border-strong)",
                      borderRadius: "0.5rem",
                      marginTop: "0.25rem",
                      padding: "0.25rem 0",
                      width: "100%",
                      maxHeight: "14rem",
                      overflowY: "auto",
                      listStyle: "none",
                      boxShadow: "var(--shadow-md)",
                    }}
                  >
                    {filteredSettlementCurrencies.map((c) => (
                      <li
                        key={c.code}
                        style={{
                          padding: "0.45rem 0.85rem",
                          cursor: "pointer",
                          fontSize: "0.88rem",
                          background: c.code === settlementCurrencyCode ? "var(--primary-light)" : "var(--bg-card-hover)",
                        }}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setSettlementCurrencyCode(c.code);
                          setSettlementCurrencyQuery(c.code);
                          setSettlementCurrencyOpen(false);
                        }}
                      >
                        <strong>{c.code}</strong>
                        {c.symbol ? ` (${c.symbol})` : ""} &mdash; {c.name}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </div>
          </div>

          <div className="panel">
            <h3>旅伴資訊</h3>
            <div className="row">
              <div>
                <label className="label">大人數量</label>
                <input
                  className="input"
                  type="number"
                  min={1}
                  value={adultCount}
                  onChange={(e) => setAdultCount(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
              <div>
                <label className="label">小孩數量</label>
                <input
                  className="input"
                  type="number"
                  min={0}
                  value={childCount}
                  onChange={(e) => setChildCount(Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
            </div>

            <div className="mt">
              <p className="text-muted">大人姓名（記帳分帳使用）</p>
              <div className="list">
                {adults.map((adult, index) => (
                  <div key={`adult-${index + 1}`} style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                    {/* input-group 風格：input + 按鈕貼合 */}
                    <div style={{ display: "flex", flex: 1 }}>
                      <input
                        className="input"
                        style={{
                          flex: 1,
                          borderTopRightRadius: index > 0 ? 0 : undefined,
                          borderBottomRightRadius: index > 0 ? 0 : undefined,
                          borderRight: index > 0 ? "none" : undefined,
                        }}
                        placeholder={`大人 ${index + 1} 姓名`}
                        value={adult.name}
                        readOnly={Boolean(adult.travellerId)}
                        onChange={(e) => {
                          const next = [...adults];
                          next[index] = { ...next[index], name: e.target.value };
                          setAdults(next);
                        }}
                        required
                      />
                      {index > 0 ? (
                      <button
                        type="button"
                        className="ghost-btn"
                        onClick={() => openFriendModal(index)}
                        title="搜尋好友"
                        aria-label={`搜尋大人 ${index + 1} 的好友`}
                        style={{
                          borderTopLeftRadius: 0,
                          borderBottomLeftRadius: 0,
                          borderLeft: "1px solid var(--border-subtle)",
                          padding: "0 0.75rem",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        }}
                      >
                        <Search size={16} />
                      </button>
                      ) : null}
                    </div>

                    {adult.travellerId && adult.travellerId !== session?.traveller.id ? (
                      <button
                        type="button"
                        className="ghost-btn"
                        style={{ padding: "0.35rem 0.55rem", fontSize: "0.78rem" }}
                        onClick={() => unbindFriend(index)}
                        title="解除綁定"
                      >
                        解除
                      </button>
                    ) : null}

                    <label
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.35rem",
                        fontSize: "0.83rem",
                        whiteSpace: "nowrap",
                        cursor: "pointer",
                        color: "var(--ink-1)",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={adult.isPayer}
                        onChange={(e) => {
                          const next = [...adults];
                          next[index] = { ...next[index], isPayer: e.target.checked };
                          setAdults(next);
                        }}
                      />
                      加入分帳
                    </label>
                  </div>
                ))}
              </div>
            </div>

            {children.length > 0 ? (
              <div className="mt">
                <p className="text-muted">小孩姓名與年齡（0-18）</p>
                <div className="list">
                  {children.map((child, index) => (
                    <div key={`child-${index + 1}`} style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                      <input
                        className="input"
                        placeholder={`小孩 ${index + 1} 姓名`}
                        value={child.name}
                        onChange={(e) => {
                          const next = [...children];
                          next[index] = { ...next[index], name: e.target.value };
                          setChildren(next);
                        }}
                        required
                      />
                      <input
                        className="input"
                        type="number"
                        min={0}
                        max={18}
                        value={child.age}
                        onChange={(e) => {
                          const next = [...children];
                          next[index] = { ...next[index], age: Math.max(0, Math.min(18, Number(e.target.value) || 0)) };
                          setChildren(next);
                        }}
                        required
                      />
                      <label style={{ display: "flex", alignItems: "center", gap: "0.35rem", fontSize: "0.83rem", whiteSpace: "nowrap", cursor: "pointer", color: "var(--ink-1)" }}>
                        <input
                          type="checkbox"
                          checked={child.isPayer ?? false}
                          onChange={(e) => {
                            const next = [...children];
                            next[index] = { ...next[index], isPayer: e.target.checked };
                            setChildren(next);
                          }}
                        />
                        加入分帳
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>

          {isFriendModalOpen ? (
            <div
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(9, 11, 15, 0.5)",
                display: "grid",
                placeItems: "center",
                zIndex: 120,
                padding: "1rem",
              }}
              onClick={() => setIsFriendModalOpen(false)}
            >
              <div
                className="panel"
                style={{ width: "min(42rem, 100%)", maxHeight: "85vh", overflow: "auto" }}
                onClick={(e) => e.stopPropagation()}
              >
                <h3>搜尋朋友帳號</h3>
                <p className="text-muted">
                  輸入 Email 或姓名可即時篩選你的好友清單，或輸入完整Email按下 Search 查詢帳號。
                </p>

                <div style={{ position: "relative" }}>
                  <div style={{ display: "flex", alignItems: "stretch", marginTop: "0.5rem" }}>
                    <input
                      className="input"
                      placeholder="輸入朋友 Email 或姓名"
                      ref={friendInputRef}
                      value={friendEmailQuery}
                      onChange={(e) => {
                        setFriendEmailQuery(e.target.value);
                        setShowFriendDropdown(true);
                        updateDropdownPosition();
                      }}
                      onFocus={() => {
                        if (friendEmailQuery.trim().length > 0) {
                          setShowFriendDropdown(true);
                          updateDropdownPosition();
                        }
                      }}
                      onBlur={() => {
                        setTimeout(() => setShowFriendDropdown(false), 150);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleSearchByApi();
                        }
                      }}
                      style={{
                        borderTopRightRadius: 0,
                        borderBottomRightRadius: 0,
                        flex: 1,
                      }}
                    />
                    <button
                      type="button"
                      className="ghost-btn"
                      onClick={handleSearchByApi}
                      disabled={apiSearchBusy || friendEmailQuery.trim().length === 0}
                      title="查詢帳號"
                      aria-label="查詢帳號"
                      style={{
                        borderTopLeftRadius: 0,
                        borderBottomLeftRadius: 0,
                        borderLeft: "1px solid var(--border-subtle)",
                        padding: "0 0.75rem",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Search size={16} />
                    </button>
                  </div>
                  {busyFriends ? <p className="text-muted mt">讀取好友清單中...</p> : null}

                  {/* 打字即時過濾本地好友清單的下拉選單，維持原本行為 */}
          {showFriendDropdown && !busyFriends && friendEmailQuery.trim().length > 0 && dropdownRect
            ? createPortal(
              <div
                className="panel"
                style={{
                  position: "fixed",
                  top: dropdownRect.top,
                  left: dropdownRect.left,
                  width: dropdownRect.width,
                  maxHeight: dropdownRect.maxHeight,
                  overflowY: "auto",
                  zIndex: 130,
                  padding: "0.4rem",
                  boxShadow: "0 8px 24px rgba(0,0,0,0.25)",
                }}
              >
                {filteredFriends.length === 0 ? (
                  <p className="text-muted" style={{ padding: "0.5rem" }}>
                    好友清單中找不到符合條件的朋友，可以按 Search 向伺服器查詢。
                  </p>
                ) : (
                  filteredFriends.map((friend) => (
                    <div
                      key={friend.id}
                      onClick={() => {
                        setSelectedFriendId(friend.id);
                        setSelectedFriend(friend);
                        setFriendEmailQuery(friend.name);
                        setApiSearchResult(null);
                        setApiSearchError("");
                        setShowFriendDropdown(false);
                      }}
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "0.1rem",
                        padding: "0.5rem 0.6rem",
                        borderRadius: "0.5rem",
                        cursor: "pointer",
                        background:
                          selectedFriendId === friend.id ? "var(--surface-hover, rgba(255,255,255,0.06))" : "transparent",
                      }}
                      onMouseDown={(e) => e.preventDefault()}
                    >
                      <strong>{friend.name}</strong>
                      <span className="text-muted">{friend.email ?? "(無 Email)"}</span>
                    </div>
                  ))
                )}
              </div>,
              document.body,
            )
            : null}
        </div>

        {friendError ? <p className="warn mt">{friendError}</p> : null}

        {/* 按下 Search 按鈕後，向後端 API 查詢的結果 */}
        {apiSearchBusy ? <p className="text-muted mt">查詢中...</p> : null}
        {apiSearchError ? <p className="warn mt">{apiSearchError}</p> : null}
        {apiSearchResult ? (
          <div
            className="panel mt"
            style={{ padding: "0.6rem 0.8rem", display: "flex", flexDirection: "column", gap: "0.2rem" }}
          >
            <span className="text-muted">查詢結果：</span>
            <div
              onClick={() => {
                setSelectedFriendId(apiSearchResult.id);
                setSelectedFriend(apiSearchResult);
                setFriendEmailQuery(apiSearchResult.name);
                setApiSearchResult(null);
                setApiSearchError("");
              }}
              style={{
                display: "flex",
                flexDirection: "column",
                gap: "0.1rem",
                padding: "0.5rem 0.6rem",
                borderRadius: "0.5rem",
                cursor: "pointer",
              }}
            >
              <strong>{apiSearchResult.name}</strong>
              <span className="text-muted">{apiSearchResult.email ?? "(無 Email)"}</span>
            </div>
          </div>
        ) : null}

        {selectedFriendId ? (
          <p className="text-muted mt">
            已選擇：<strong>{friendEmailQuery}</strong>
          </p>
        ) : null}

        <div className="row mt">
          <button
            type="button"
            className="cta-btn"
            disabled={!selectedFriendId}
            onClick={bindSelectedFriend}
          >
            綁定到旅伴
          </button>
          <button type="button" className="ghost-btn" onClick={() => setIsFriendModalOpen(false)}>
            取消
          </button>
        </div>
      </div>
    </div>
  ) : null}

          <div className="panel">
            <h3>班機資訊（非必填）</h3>
            {flights.length === 0 ? <p className="text-muted">目前尚無航班資料，可手動補充或使用 Google 匯入。</p> : null}
            <ul className="list">
              {flights.map((flight, index) => (
                <li key={`flight-${index + 1}`} className="flight-item">
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.75rem" }}>
                    <span style={{ fontWeight: 600, fontSize: "0.88rem", color: "var(--ink-1)" }}>航班 {index + 1}</span>
                    <button
                      type="button"
                      className="ghost-btn"
                      style={{ padding: "0.2rem 0.65rem", fontSize: "0.8rem", color: "var(--danger)", borderColor: "var(--danger)" }}
                      onClick={() => setFlights((prev) => prev.filter((_, i) => i !== index))}
                    >
                      刪除
                    </button>
                  </div>
                  <div className="row">
                    <input
                      className="input"
                      placeholder="航班號碼（如 BR087）"
                      value={flight.flightNumber}
                      onChange={(e) => {
                        const next = [...flights];
                        next[index] = { ...next[index], flightNumber: e.target.value };
                        setFlights(next);
                      }}
                    />
                    <select
                      className="select"
                      value={flight.direction}
                      onChange={(e) => {
                        const next = [...flights];
                        next[index] = { ...next[index], direction: e.target.value as FlightInfo["direction"] };
                        setFlights(next);
                      }}
                    >
                      <option value="Outbound">去程</option>
                      <option value="Return">回程</option>
                      <option value="Transit">中轉</option>
                    </select>
                  </div>

                  <div className="row mt">
                    <div style={{ flex: 1 }}>
                      <label className="label">出發機場代碼</label>
                      <input
                        className="input"
                        placeholder="如 TPE"
                        maxLength={3}
                        value={flight.departureAirport}
                        onChange={(e) => {
                          const next = [...flights];
                          next[index] = { ...next[index], departureAirport: e.target.value.toUpperCase() };
                          setFlights(next);
                        }}
                        onBlur={(e) => lookupIataName(e.target.value)}
                      />
                      {flight.departureAirport && iataNames[flight.departureAirport.toUpperCase()] ? (
                        <p className="text-muted" style={{ fontSize: "0.78rem", marginTop: "0.25rem" }}>
                          {iataNames[flight.departureAirport.toUpperCase()]}
                        </p>
                      ) : null}
                    </div>
                    <div style={{ flex: 1 }}>
                      <label className="label">抵達機場代碼</label>
                      <input
                        className="input"
                        placeholder="如 CDG"
                        maxLength={3}
                        value={flight.arrivalAirport}
                        onChange={(e) => {
                          const next = [...flights];
                          next[index] = { ...next[index], arrivalAirport: e.target.value.toUpperCase() };
                          setFlights(next);
                        }}
                        onBlur={(e) => lookupIataName(e.target.value)}
                      />
                      {flight.arrivalAirport && iataNames[flight.arrivalAirport.toUpperCase()] ? (
                        <p className="text-muted" style={{ fontSize: "0.78rem", marginTop: "0.25rem" }}>
                          {iataNames[flight.arrivalAirport.toUpperCase()]}
                        </p>
                      ) : null}
                    </div>
                  </div>

                  <div className="row mt">
                    <div>
                      <label className="label">起飛時間</label>
                      <input
                        className="input"
                        type="datetime-local"
                        value={toDateTimeString(flight.departureTime)}
                        onChange={(e) => {
                          const next = [...flights];
                          next[index] = { ...next[index], departureTime: toDateTimeString(e.target.value) };
                          setFlights(next);
                        }}
                      />
                    </div>
                    <div>
                      <label className="label">抵達時間</label>
                      <input
                        className="input"
                        type="datetime-local"
                        value={toDateTimeString(flight.arrivalTime)}
                        onChange={(e) => {
                          const next = [...flights];
                          next[index] = { ...next[index], arrivalTime: toDateTimeString(e.target.value) };
                          setFlights(next);
                        }}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <button
              type="button"
              className="ghost-btn mt"
              onClick={() =>
                setFlights((prev) => [
                  ...prev,
                  { flightNumber: "", airline: "", departureAirport: "", arrivalAirport: "", departureTime: "", arrivalTime: "", direction: "Outbound" },
                ])
              }
            >
              手動新增一筆航班
            </button>
          </div>

          <div style={{ display: "flex", gap: "0.75rem", flexWrap: "wrap" }}>
            <button className="cta-btn" type="submit" disabled={!canSubmit || busySubmit}>
              {busySubmit ? (mode === "new" ? "建立中..." : "儲存中...") : (mode === "new" ? "建立旅程" : "儲存變更")}
            </button>
            {mode === "edit" ? (
              <button type="button" className="ghost-btn" onClick={() => onSave ? onSave() : router.back()}>
                取消
              </button>
            ) : 
            <Link href={`/dashboard`} className="ghost-btn">取消</Link>}
          </div>
        </form>
    </>
  );

  if (compact) return formContent;

  return (
    <AuthGuard>
      <section>{formContent}</section>
    </AuthGuard>
  );
}
