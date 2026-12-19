"use client";

import { use, useState } from "react";
import { useApp } from "@/components/app-provider";
import { TravelForm } from "@/components/travel-form";
import { formatDateTime } from "@/lib/format";
import type { FlightInfo } from "@/types/domain";

const DIRECTION_LABEL: Record<FlightInfo["direction"], string> = {
  Outbound: "去程",
  Return: "回程",
  Transit: "中轉",
};

export default function TravelInfoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { session, travels } = useApp();
  const travel = travels.find((t) => t.id === id);
  const [editing, setEditing] = useState(false);

  if (!travel) return null;

  if (editing) {
    return (
      <TravelForm
        mode="edit"
        travelId={id}
        initialTravel={travel}
        compact
        onSave={() => setEditing(false)}
      />
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {/* 基本資料 */}
      <div className="panel">
        <h3 style={{ marginTop: 0 }}>基本資料</h3>
        <div className="row">
          <div>
            <p className="label">旅程名稱</p>
            <p style={{ margin: "0.2rem 0 0", fontWeight: 600 }}>{travel.title}</p>
          </div>
          <div>
            <p className="label">目的地</p>
            <p style={{ margin: "0.2rem 0 0" }}>{travel.destination || "—"}</p>
          </div>
        </div>
        <div className="row mt">
          <div>
            <p className="label">起始日</p>
            <p style={{ margin: "0.2rem 0 0" }}>{travel.startDate || "—"}</p>
          </div>
          <div>
            <p className="label">結束日</p>
            <p style={{ margin: "0.2rem 0 0" }}>{travel.endDate || "—"}</p>
          </div>
        </div>
        <div className="row mt">
          <div>
            <p className="label">消費貨幣</p>
            <p style={{ margin: "0.2rem 0 0" }}>{travel.consumptionCurrencyCode || "—"}</p>
          </div>
          <div>
            <p className="label">結算貨幣</p>
            <p style={{ margin: "0.2rem 0 0" }}>{travel.settlementCurrencyCode || "—"}</p>
          </div>
        </div>
      </div>

      {/* 旅伴資訊 */}
      <div className="panel">
        <h3 style={{ marginTop: 0 }}>旅伴資訊</h3>
        {travel.adults.length > 0 && (
          <div>
            <p className="label">大人</p>
            <ul className="list" style={{ marginTop: "0.4rem" }}>
              {travel.adults.map((a) => (
                <li key={a.id} className="list-item" style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>{a.name}</span>
                  {a.isPayer !== false && (
                    <span className="text-muted" style={{ fontSize: "0.82rem" }}>加入分帳</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
        {travel.children.length > 0 && (
          <div className="mt">
            <p className="label">小孩</p>
            <ul className="list" style={{ marginTop: "0.4rem" }}>
              {travel.children.map((c) => (
                <li key={c.id} className="list-item" style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>{c.name}　<span className="text-muted" style={{ fontSize: "0.82rem" }}>{c.age} 歲</span></span>
                  {c.isPayer && (
                    <span className="text-muted" style={{ fontSize: "0.82rem" }}>加入分帳</span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* 班機資訊 */}
      {travel.flights.length > 0 && (
        <div className="panel">
          <h3 style={{ marginTop: 0 }}>班機資訊</h3>
          <ul className="list" style={{ marginTop: "0.4rem" }}>
            {travel.flights.map((f, i) => (
              <li key={i} className="list-item">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.4rem" }}>
                  <div>
                    <span style={{ fontWeight: 600 }}>{f.flightNumber || `航班 ${i + 1}`}</span>
                    <span className="text-muted" style={{ marginLeft: "0.5rem", fontSize: "0.85rem" }}>
                      {DIRECTION_LABEL[f.direction]}
                    </span>
                  </div>
                  <span style={{ fontSize: "0.88rem" }}>
                    {f.departureAirport || "—"} → {f.arrivalAirport || "—"}
                  </span>
                </div>
                {(f.departureTime || f.arrivalTime) && (
                  <p className="text-muted" style={{ margin: "0.2rem 0 0", fontSize: "0.82rem" }}>
                    {formatDateTime(f.departureTime)} → {formatDateTime(f.arrivalTime)}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {travel.createdBy === session?.traveller.id ?
      <div>
        <button className="ghost-btn" type="button" onClick={() => setEditing(true)}>
          編輯旅程資訊
        </button>
      </div> : null}
    </div>
  );
}
