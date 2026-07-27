"use client";

import { use, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useApi } from "@/lib/use-api";
import { useApp } from "@/components/app-provider";
import { EXPENSE_CATEGORIES, getExpenseCategoryMeta, isExpenseCategoryValue } from "@/lib/expense-categories";
import { ExpenseCategoryIcon } from "@/components/expense-category-picker";
import { formatCurrency } from "@/lib/format";
import type { MemberExpenseRecord } from "@/types/domain";

export default function MemberExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const { id: travelId } = use(params);
  const searchParams = useSearchParams();
  const { ready, travels } = useApp();
  const apiHook = useApi();

  const travel = travels.find((t) => t.id === travelId);
  const settlementCurrencyCode = travel?.settlementCurrencyCode ?? "TWD";

  const [records, setRecords] = useState<MemberExpenseRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedMemberId, setSelectedMemberId] = useState<string | null>(
    searchParams.get("memberId"),
  );
  const [itemNameFilter, setItemNameFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setLoading(true);
    });
    apiHook.getMemberExpense(travelId)
      .then((res) => { if (!cancelled) setRecords(res.data); })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [ready, travelId, apiHook]);

  const members = travel ? [...travel.adults, ...travel.children] : [];

  const memberMap = Object.fromEntries(members.map((m) => [m.id, m.name]));

  const totals = useMemo(() => {
    const map: Record<string, number> = {};
    for (const r of records) {
      map[r.memberId] = (map[r.memberId] ?? 0) + r.amount;
    }
    return map;
  }, [records]);

  const memberItems = useMemo(
    () => records.filter((r) => r.memberId === selectedMemberId),
    [records, selectedMemberId],
  );

  const filteredSelectedItems = useMemo(() => {
    const keyword = itemNameFilter.trim().toLowerCase();

    return memberItems.filter((item) => {
      const matchName =
        keyword.length === 0 || item.itemName.toLowerCase().includes(keyword);

      const matchCategory =
        categoryFilter === "all" || (item.category?.trim() ?? "") === categoryFilter;

      return matchName && matchCategory;
    });
  }, [memberItems, itemNameFilter, categoryFilter]);

  const selectedTotal = useMemo(
    () => filteredSelectedItems.reduce((sum, item) => sum + item.amount, 0),
    [filteredSelectedItems],
  );

  const handleExport = async () => {
    if (!selectedMemberId) return;
    setExporting(true);
    try {
      const { blob, filename } = await apiHook.exportMemberExpense(selectedMemberId);
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error(err);
      alert(err instanceof Error ? err.message : "匯出失敗,請稍後再試");
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <h2 className="section-title" style={{ marginBottom: "1rem" }}>個人花費明細</h2>

      {loading ? (
        <p className="text-muted">載入中…</p>
      ) : members.length === 0 ? (
        <p className="text-muted">尚無成員資料。</p>
      ) : (
        <>
          <div style={{ display: "flex", flexWrap: "wrap", gap: "0.6rem", marginBottom: "1.25rem" }}>
            {members.map((member) => {
              const isSelected = selectedMemberId === member.id;
              const total = totals[member.id] ?? 0;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => {
                    setSelectedMemberId(isSelected ? null : member.id);
                    setItemNameFilter("");
                    setCategoryFilter("all");
                  }}
                  style={{
                    padding: "0.5rem 1rem",
                    borderRadius: "var(--radius, 6px)",
                    border: `1.5px solid ${isSelected ? "#5b4fc7" : "var(--border)"}`,
                    background: "var(--surface, #fff)",
                    color: isSelected ? "#5b4fc7" : "var(--ink)",
                    cursor: "pointer",
                    fontWeight: isSelected ? 600 : 400,
                    fontSize: "0.9rem",
                    transition: "all 0.12s",
                  }}
                >
                  {member.name}
                  <span style={{ marginLeft: "0.5rem", opacity: 0.75, fontWeight: 400, fontSize: "0.82rem" }}>
                    {formatCurrency(total, settlementCurrencyCode)}
                  </span>
                </button>
              );
            })}
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
              gap: "0.65rem",
              marginBottom: "1rem",
            }}
          >
          <input
            type="text"
            value={itemNameFilter}
            onChange={(e) => setItemNameFilter(e.target.value)}
            placeholder="依項目名稱搜尋"
            aria-label="依項目名稱搜尋"
            className="input"
          />
          <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="篩選花費類別"
              className="select"
            >
              <option value="all">全部類別</option>
              {EXPENSE_CATEGORIES.map((category) => {
                return (
                  <option key={category.value} value={category.value}>
                    {category.label}
                  </option>
                );
              })}
            </select>
          </div>
          {selectedMemberId && (
            <div className="panel">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "0.75rem" }}>
              <p style={{ margin: 0, fontWeight: 700, fontSize: "1.05rem" }}>
                {memberMap[selectedMemberId] ?? selectedMemberId}
                <span style={{ marginLeft: "0.5rem", fontWeight: 400, fontSize: "0.85rem", color: "var(--ink-muted)" }}>
                  <button
                    type="button"
                    onClick={handleExport}
                    disabled={exporting}
                    title={`匯出${memberMap[selectedMemberId] ?? selectedMemberId}的全部花費紀錄`}
                    className="ghost-btn"
                    style={{ fontSize: "0.85rem", padding: "0.3rem 0.75rem" }}
                  >
                    {exporting ? "匯出中…" : "匯出Excel"}
                  </button>
                </span>
              </p>
              <div style={{ display: "flex", alignItems: "baseline", gap: "0.75rem" }}>
                <p style={{ margin: 0, fontWeight: 700, fontSize: "1.05rem" }}>
                  {formatCurrency(selectedTotal, settlementCurrencyCode)}
                </p>
              </div>
            </div>

              {filteredSelectedItems.length === 0 ? (
                <p className="text-muted" style={{ fontSize: "0.88rem" }}>無花費紀錄。</p>
              ) : (
                <ul style={{ listStyle: "none", padding: 0, margin: 0 }}>
                  {filteredSelectedItems.map((item) => (
                    <li key={item.expenseId}>
                      {(() => {
                        const iconCategory = isExpenseCategoryValue(item.category) ? item.category : "Other";
                        const categoryMeta = getExpenseCategoryMeta(iconCategory);
                        return (
                      <Link href={`/travel/${travelId}/expense/${item.expenseId}?from=member-expense&memberId=${selectedMemberId}`} className="me-row" style={{ textDecoration: "none", color: "inherit", cursor: "pointer" }}>
                        <div className="me-left">
                          {item.expenseTime && (
                            <span className="me-time">
                              {item.expenseTime.slice(0, 16).replace("T", " ")}
                            </span>
                          )}
                          <span className="me-name" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                            <span
                              aria-hidden="true"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: "1.5rem",
                                height: "1.5rem",
                                borderRadius: "8px",
                                color: categoryMeta?.color ?? "#475569"
                              }}
                            >
                              <ExpenseCategoryIcon category={iconCategory} />
                            </span>
                            {item.itemName}
                          </span>
                        </div>
                        <span className="me-amount">
                          {formatCurrency(item.amount, settlementCurrencyCode)}
                        </span>
                      </Link>
                        );
                      })()}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
