"use client";
import { use, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AuthGuard } from "@/components/auth-guard";
import { useApp } from "@/components/app-provider";
import { useApi } from "@/lib/use-api";
import { mapResponseToTravel } from "@/lib/travel-mapper";

export default function TravelLayout({
  params,
  children,
}: {
  params: Promise<{ id: string }>;
  children: React.ReactNode;
}) {
  const { id } = use(params);
  const { ready, travels, updateTravel: updateTravelInApp } = useApp();
  const { getTravel } = useApi();
  const travel = useMemo(() => travels.find((t) => t.id === id), [travels, id]);
  const pathname = usePathname();
  const [loadingDetails, setLoadingDetails] = useState(false);
  const loadingTravelIdRef = useRef<string | null>(null);
  const loadedTravelIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!id || !ready) return;
    const hasRealMembers = travel?.adults?.some((m) => m.name.trim() !== "");
    if (travel && hasRealMembers) {
      loadedTravelIdRef.current = id;
      return;
    }
    if (loadingTravelIdRef.current === id || loadedTravelIdRef.current === id) return;

    let cancelled = false;
    loadingTravelIdRef.current = id;
    queueMicrotask(() => {
      if (!cancelled) setLoadingDetails(true);
    });
    getTravel(id)
      .then((res) => {
        if (!cancelled) {
          updateTravelInApp(mapResponseToTravel(res.data));
          loadedTravelIdRef.current = id;
        }
      })
      .catch((err) => {
        console.error("Failed to load travel details:", err);
      })
      .finally(() => {
        if (loadingTravelIdRef.current === id) {
          loadingTravelIdRef.current = null;
        }
        if (!cancelled) setLoadingDetails(false);
      });
    return () => {
      cancelled = true;
      if (loadingTravelIdRef.current === id) {
        loadingTravelIdRef.current = null;
      }
    };
  }, [id, ready, travel, getTravel, updateTravelInApp]);

  if (!travel) {
    return (
      <AuthGuard>
        <section>
          <h1 className="section-title">{loadingDetails ? "載入中…" : "找不到旅程"}</h1>
          <p className="text-muted">{loadingDetails ? "正在載入旅程詳細資訊…" : "此旅程不存在或已被刪除。"}</p>
          {!loadingDetails && (
            <Link href="/dashboard" className="ghost-btn mt">
              ← 返回旅程總覽
            </Link>
          )}
        </section>
      </AuthGuard>
    );
  }

  return (
    <AuthGuard>
      <section>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "flex-start",
            flexWrap: "wrap",
            gap: "0.75rem",
            marginBottom: "1.25rem",
          }}
        >
          <div>
            <h1 className="section-title" style={{ marginBottom: "0.25rem" }}>
              {travel.title}
            </h1>
            <p className="text-muted" style={{ margin: 0 }}>
              {travel.destination} &middot; {travel.startDate} &#8594; {travel.endDate}
            </p>
          </div>
          <Link
            href="/dashboard"
            className="ghost-btn"
            style={{ fontSize: "0.85rem", padding: "0.3rem 0.75rem" }}
          >
            ← 返回總覽
          </Link>
        </div>

        <nav className="nav-row">
          <Link
            href={`/travel/${id}/info`}
            className={pathname.endsWith("/info") ? "nav-pill active" : "nav-pill"}
          >
            旅程資訊
          </Link>
          <Link
            href={`/travel/${id}/itinerary`}
            className={pathname.endsWith("/itinerary") ? "nav-pill active" : "nav-pill"}
          >
            每日行程
          </Link>
          <Link
            href={`/travel/${id}/checklist`}
            className={pathname.endsWith("/checklist") ? "nav-pill active" : "nav-pill"}
          >
            行李清單
          </Link>
          <Link
            href={`/travel/${id}/expenses`}
            className={pathname.endsWith("/expenses") ? "nav-pill active" : "nav-pill"}
          >
            記帳分帳
          </Link>
          <Link
            href={`/travel/${id}/member-expense`}
            className={pathname.endsWith("/member-expense") ? "nav-pill active" : "nav-pill"}
          >
            個人花費明細
          </Link>
        </nav>

        {children}
      </section>
    </AuthGuard>
  );
}
