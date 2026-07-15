"use client";

import { useMemo, useState } from "react";
import { AuthGuard } from "@/components/auth-guard";
import { useApp } from "@/components/app-provider";
import { uid } from "@/lib/format";

export default function ChecklistPage() {
  const { travels, checklist, addChecklistItem, toggleChecklistItem } = useApp();
  const [travelId, setTravelId] = useState("");
  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState("General");
  const [degree, setDegree] = useState<"Important" | "General">("General");

  const activeTravelId = travelId || travels[0]?.id || "";

  const items = useMemo(
    () => checklist.filter((item) => item.travelId === activeTravelId),
    [checklist, activeTravelId],
  );

  return (
    <AuthGuard>
      <section>
        <h1 className="section-title">行李清單 Check List</h1>

        <div className="panel">
          <div className="row">
            <div>
              <label className="label">選擇旅程</label>
              <select className="select" value={activeTravelId} onChange={(e) => setTravelId(e.target.value)}>
                {travels.map((travel) => (
                  <option key={travel.id} value={travel.id}>
                    {travel.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label">物品分類</label>
              <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} />
            </div>
          </div>

          <div className="row mt">
            <div>
              <label className="label">物品名稱</label>
              <input className="input" value={itemName} onChange={(e) => setItemName(e.target.value)} />
            </div>
            <div>
              <label className="label">重要程度</label>
              <select
                className="select"
                value={degree}
                onChange={(e) => setDegree(e.target.value as "Important" | "General")}
              >
                <option value="Important">Important</option>
                <option value="General">General</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            className="cta-btn mt"
            onClick={() => {
              if (!activeTravelId || !itemName.trim()) {
                return;
              }
              addChecklistItem({
                id: uid("chk"),
                travelId: activeTravelId,
                itemName: itemName.trim(),
                category: category.trim() || "General",
                degree,
                isChecked: false,
              });
              setItemName("");
            }}
          >
            新增物品
          </button>
        </div>

        <section className="mt">
          {items.length === 0 ? (
            <p className="text-muted">尚無清單項目。</p>
          ) : (
            <ul className="list">
              {items.map((item) => (
                <li key={item.id} className="list-item">
                  <label style={{ display: "flex", gap: "0.65rem", alignItems: "center", cursor: "pointer" }}>
                    <input
                      type="checkbox"
                      checked={item.isChecked}
                      onChange={() => toggleChecklistItem(item.id)}
                    />
                    <span style={{
                      textDecoration: item.isChecked ? "line-through" : "none",
                      opacity: item.isChecked ? 0.5 : 1,
                    }}>
                      {item.itemName}
                    </span>
                    {item.degree === "Important" ? (
                      <span className="tag tag-rose">重要</span>
                    ) : null}
                    <small className="text-muted">{item.category}</small>
                  </label>
                </li>
              ))}
            </ul>
          )}
        </section>
      </section>
    </AuthGuard>
  );
}
