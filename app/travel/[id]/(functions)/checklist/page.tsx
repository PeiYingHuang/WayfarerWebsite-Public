"use client";

import { use, useMemo, useState } from "react";
import { useApp } from "@/components/app-provider";
import { uid } from "@/lib/format";

function ChecklistTab({ travelId }: { travelId: string }) {
  const { checklist, addChecklistItem, toggleChecklistItem } = useApp();
  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState("General");
  const [degree, setDegree] = useState<"Important" | "General">("General");

  const checklistItems = useMemo(
    () => checklist.filter((item) => item.travelId === travelId),
    [checklist, travelId],
  );

  return (
    <>
      <div className="panel">
        <div className="row">
          <div>
            <label className="label">物品分類</label>
            <input className="input" value={category} onChange={(e) => setCategory(e.target.value)} />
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
        <div className="row mt">
          <div>
            <label className="label">物品名稱</label>
            <input className="input" value={itemName} onChange={(e) => setItemName(e.target.value)} />
          </div>
        </div>
        <button
          type="button"
          className="cta-btn mt"
          onClick={() => {
            if (!itemName.trim()) return;
            addChecklistItem({
              id: uid("chk"),
              travelId,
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
        {checklistItems.length === 0 ? (
          <p className="text-muted">尚無清單項目。</p>
        ) : (
          <ul className="list">
            {checklistItems.map((item) => (
              <li key={item.id} className="list-item">
                <label style={{ display: "flex", gap: "0.65rem", alignItems: "center", cursor: "pointer" }}>
                  <input
                    type="checkbox"
                    checked={item.isChecked}
                    onChange={() => toggleChecklistItem(item.id)}
                  />
                  <span style={{ textDecoration: item.isChecked ? "line-through" : "none", opacity: item.isChecked ? 0.5 : 1 }}>
                    {item.itemName}
                  </span>
                  {item.degree === "Important" ? <span className="tag tag-rose">重要</span> : null}
                  <small className="text-muted">{item.category}</small>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

export default function ChecklistPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ChecklistTab travelId={id} />;
}
