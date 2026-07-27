"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AuthGuard } from "@/components/auth-guard";
import { useApp } from "@/components/app-provider";
import { useApi } from "@/lib/use-api";
import { daysUntil } from "@/lib/format";
import type { FlightInfo, Travel, TravelSummary } from "@/types/domain";

const UPCOMING_CUTOFF_MS = Date.now() - 86400000;

function mapSummaryToTravel(t: TravelSummary): Travel {
  return {
    id: t.id,
    title: t.title,
    destination: t.destination ?? "",
    startDate: t.startDate ?? "",
    endDate: t.endDate ?? "",
    consumptionCurrencyCode: "TWD",
    settlementCurrencyCode: "TWD",
    adults: Array.from({ length: t.adultCount }, (_, i) => ({
      id: `adult-${i}`,
      name: `大人 ${i + 1}`,
      travellerId: "",
      isPayer: true,
    })),
    children: Array.from({ length: t.childCount }, (_, i) => ({ id: `child-${i}`, name: `小孩 ${i + 1}`, age: 0, isPayer: false })),
    flights: Array.from({ length: t.flightCount }, () => ({
      flightNumber: "",
      airline: "",
      departureAirport: "",
      arrivalAirport: "",
      departureTime: "",
      arrivalTime: "",
      direction: "Outbound" as FlightInfo["direction"],
    })),
    createdBy: "",
    createdAt: t.createdAt,
  };
}

function TravelList({
  travels,
  busyDeleting,
  onDelete,
  showDays,
}: {
  travels: Travel[];
  busyDeleting: string | null;
  onDelete: (id: string) => void;
  showDays: boolean;
}) {
  return (
    <ul className="list">
      {travels.map((travel) => (
        <li key={travel.id} className="list-item" style={{ padding: 0, cursor: "pointer" }}>
          <Link
            href={`/travel/${travel.id}`}
            style={{ display: "block", padding: "0.85rem 1rem 0.6rem", textDecoration: "none", color: "inherit" }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <strong style={{ fontSize: "1.02rem" }}>{travel.title}</strong>
                <p className="text-muted" style={{ margin: "0.25rem 0" }}>
                  {travel.destination}
                </p>
                <p className="text-muted" style={{ margin: "0.25rem 0" }}>
                  {travel.startDate} → {travel.endDate}
                </p>
              </div>
              {showDays ? <span className="tag tag-primary">{daysUntil(travel.startDate)} 天</span> : null}
            </div>
            <p className="text-muted" style={{ margin: "0 0 0.25rem", fontSize: "0.85rem" }}>
              {travel.adults.length} 位大人 &middot; {travel.children.length} 位小孩 &middot; {travel.flights.length} 筆航班
            </p>
          </Link>
          <div style={{ padding: "0 1rem 0.75rem", display: "flex", justifyContent: "flex-end" }}>
            <button
              type="button"
              className="ghost-btn"
              style={{ padding: "0.3rem 0.75rem", fontSize: "0.82rem", color: "var(--danger)", borderColor: "var(--danger)" }}
              disabled={busyDeleting === travel.id}
              onClick={() => onDelete(travel.id)}
            >
              {busyDeleting === travel.id ? "刪除中..." : "🗑️ 刪除"}
            </button>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function DashboardPage() {
  const { deleteTravel } = useApp();
  const apiHook = useApi();
  const [summaries, setSummaries] = useState<Travel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyDeleting, setBusyDeleting] = useState<string | null>(null);
  const [tripTab, setTripTab] = useState<"upcoming" | "history">("upcoming");

  const TODAY = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const sortedUpcoming = useMemo(() =>
    [...summaries]
      .filter((t) => t.endDate >= TODAY)
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()),
    [summaries, TODAY]);

  const sortedHistory = useMemo(() =>
    [...summaries]
      .filter((t) => t.endDate < TODAY)
      .sort((a, b) => new Date(b.startDate).getTime() - new Date(a.startDate).getTime()),
    [summaries, TODAY]);

  const handleDelete = async (id: string) => {
    if (!confirm("確定要刪除這筆旅程嗎？此操作無法復原。")) return;
    setBusyDeleting(id);
    try {
      await apiHook.deleteTravel(id);
      deleteTravel(id);
      setSummaries((prev) => prev.filter((t) => t.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "刪除旅程失敗");
    } finally {
      setBusyDeleting(null);
    }
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    apiHook.getTravelsSummary()
      .then((res) => {
        if (!cancelled) {
          setSummaries(res.data.map(mapSummaryToTravel));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "載入旅程失敗");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const upcoming = [...summaries]
    .filter((travel) => new Date(travel.startDate).getTime() >= UPCOMING_CUTOFF_MS)
    .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime())[0];

  return (
    <AuthGuard>
      <section>
        <h1 className="section-title">旅程總覽</h1>

        {error ? <p className="warn mt">{error}</p> : null}

        <div className="grid-2">
          <article className="panel">
            <h3>最近出發倒數</h3>
            {upcoming ? (
              <div style={{ display: "flex", alignItems: "baseline", gap: "0.5rem", margin: "0.5rem 0" }}>
                <span className="countdown-number">{daysUntil(upcoming.startDate)}</span>
                <span className="countdown-label">天後出發</span>
              </div>
            ) : null}
            {upcoming ? (
              <>
                <p style={{ margin: "0.3rem 0 0", fontWeight: 600 }}>{upcoming.title}</p>
                <p className="text-muted" style={{ margin: "0.25rem 0 0" }}>
                  {upcoming.startDate} → {upcoming.endDate}
                </p>
              </>
            ) : (
              <p className="text-muted">目前沒有即將到來的旅程。</p>
            )}
          </article>

          <article className="panel">
            <h3>開始新旅程</h3>
            <p className="text-muted" style={{ marginBottom: "0.85rem" }}>
              規劃你的下一趟自由行，從這裡開始。
            </p>
            <Link href="/travel/new" className="cta-btn">
              新增旅程
            </Link>
          </article>
        </div>

        <hr className="divider" />

        <section>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "0.75rem" }}>
            <h2 className="section-title" style={{ fontSize: "1.2rem", margin: 0 }}>旅程清單</h2>
            <nav className="nav-row" style={{ margin: 0 }}>
              <button
                type="button"
                className={tripTab === "upcoming" ? "nav-pill active" : "nav-pill"}
                onClick={() => setTripTab("upcoming")}
              >
                所有旅程{sortedUpcoming.length > 0 ? ` (${sortedUpcoming.length})` : ""}
              </button>
              <button
                type="button"
                className={tripTab === "history" ? "nav-pill active" : "nav-pill"}
                onClick={() => setTripTab("history")}
              >
                歷史旅程{sortedHistory.length > 0 ? ` (${sortedHistory.length})` : ""}
              </button>
            </nav>
          </div>
          {loading ? (
            <p className="text-muted">載入中...</p>
          ) : tripTab === "upcoming" ? (
            sortedUpcoming.length === 0 ? (
              <p className="text-muted">尚未建立旅程，點擊上方按鈕開始規劃吧。</p>
            ) : (
              <TravelList travels={sortedUpcoming} busyDeleting={busyDeleting} onDelete={handleDelete} showDays={true} />
            )
          ) : (
            sortedHistory.length === 0 ? (
              <p className="text-muted">目前沒有歷史旅程。</p>
            ) : (
              <TravelList travels={sortedHistory} busyDeleting={busyDeleting} onDelete={handleDelete} showDays={false} />
            )
          )}
        </section>
      </section>
    </AuthGuard>
  );
}
