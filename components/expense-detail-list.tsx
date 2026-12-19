"use client";

import { useEffect, useRef, useState } from "react";
import { formatCurrency } from "@/lib/format";

export type ExpenseDetailDraftItem = {
  id?: string | number;
  item: string;
  quantity?: number | null;
  unitPrice?: number | null;
  amount?: number;
  discount?: number | null;
  description?: string | null;
  shareAmounts?: Record<string, number>;
};

export type ExpenseDetailListMember = { id: string; name: string };

type Props<T extends ExpenseDetailDraftItem> = {
  details: T[];
  members: ExpenseDetailListMember[];
  consumptionCurrencyCode: string;
  settlementCurrencyCode: string;
  convertToSettlementAmount: (value: number) => number;
  /** Called whenever any field in details changes (name, qty, unit price, description, shareAmounts). */
  onDetailsChange: (next: T[]) => void;
  /** Called additionally after split-related changes (toggle member, manual amount edit). */
  onAfterSplitChange?: (next: T[]) => void;
  descriptionPlaceholder?: string;
  descriptionAddLabel?: string;
  /** Always render the description row even when empty (e.g. for OCR items). Default: false. */
  alwaysShowDescription?: boolean;
  /** Automatically open the split panel for the last item when a new item is added. Default: false. */
  autoOpenLastSplitOnAdd?: boolean;
  /** Redistribute shareAmounts evenly when qty or unit price changes. Default: false. */
  redistributeSharesOnAmountChange?: boolean;
};

function getItemEvenShares(total: number, names: string[]): Record<string, number> {
  if (names.length === 0) return {};
  const totalCents = Math.max(0, Math.round(total * 100));
  const baseCents = Math.floor(totalCents / names.length);
  let remainderCents = totalCents - baseCents * names.length;
  const centsByName = Object.fromEntries(names.map((n) => [n, baseCents])) as Record<string, number>;
  for (let i = 0; i < names.length && remainderCents > 0; i += 1) {
    centsByName[names[i]] += 1;
    remainderCents -= 1;
  }
  return Object.fromEntries(Object.entries(centsByName).map(([n, cents]) => [n, cents / 100]));
}

export function ExpenseDetailList<T extends ExpenseDetailDraftItem>({
  details,
  members,
  consumptionCurrencyCode,
  settlementCurrencyCode,
  convertToSettlementAmount,
  onDetailsChange,
  onAfterSplitChange,
  descriptionPlaceholder = "輸入說明",
  descriptionAddLabel = "新增說明",
  alwaysShowDescription = false,
  autoOpenLastSplitOnAdd = false,
  redistributeSharesOnAmountChange = false,
}: Props<T>) {
  const [openSplitIdx, setOpenSplitIdx] = useState<number | null>(null);
  const [editingDescriptionIdx, setEditingDescriptionIdx] = useState<number | null>(null);
  const [editingDiscountIdx, setEditingDiscountIdx] = useState<number | null>(null);
  const prevLengthRef = useRef(details.length);

  useEffect(() => {
    if (autoOpenLastSplitOnAdd && details.length > prevLengthRef.current) {
      setOpenSplitIdx(details.length - 1);
    }
    prevLengthRef.current = details.length;
  }, [details.length, autoOpenLastSplitOnAdd]);

  function handleRemove(idx: number) {
    const next = details.filter((_, i) => i !== idx) as T[];
    if (openSplitIdx === idx) setOpenSplitIdx(null);
    else if (openSplitIdx !== null && openSplitIdx > idx) setOpenSplitIdx(openSplitIdx - 1);
    if (editingDescriptionIdx === idx) setEditingDescriptionIdx(null);
    else if (editingDescriptionIdx !== null && editingDescriptionIdx > idx) setEditingDescriptionIdx(editingDescriptionIdx - 1);
    if (editingDiscountIdx === idx) setEditingDiscountIdx(null);
    else if (editingDiscountIdx !== null && editingDiscountIdx > idx) setEditingDiscountIdx(editingDiscountIdx - 1);
    onDetailsChange(next);
  }

  function handleToggleSplit(itemIdx: number, memberName: string, checked: boolean) {
    const next = [...details] as T[];
    const item = next[itemIdx];
    if (!item) return;
    const currentShares = item.shareAmounts ?? {};
    const selected = new Set(
      Object.entries(currentShares)
        .filter(([, v]) => (Number(v) || 0) > 0)
        .map(([n]) => n),
    );
    if (checked) selected.add(memberName);
    else selected.delete(memberName);
    const redistributed = getItemEvenShares(item.amount ?? 0, Array.from(selected));
    const nextShares: Record<string, number> = {};
    members.forEach((m) => { nextShares[m.name] = redistributed[m.name] ?? 0; });
    next[itemIdx] = { ...item, shareAmounts: nextShares };
    onDetailsChange(next);
    onAfterSplitChange?.(next);
  }

  function redistributeSharesForNewAmount(item: T, newAmount: number): Record<string, number> {
    const currentShares = item.shareAmounts ?? {};
    const selectedNames = Object.entries(currentShares)
      .filter(([, v]) => (Number(v) || 0) > 0)
      .map(([n]) => n);
    if (selectedNames.length === 0) return currentShares;
    const redistributed = getItemEvenShares(newAmount, selectedNames);
    const nextShares: Record<string, number> = {};
    members.forEach((m) => { nextShares[m.name] = redistributed[m.name] ?? 0; });
    return nextShares;
  }

  return (
    <div style={{ display: "grid", gap: "0.6rem", marginTop: "0.4rem" }}>
      {details.map((d, idx) => {
        const hasNegativeUnitPrice = d.unitPrice != null && Number(d.unitPrice) < 0;
        const subtotalAmount = hasNegativeUnitPrice
          ? Math.round(Number(d.unitPrice) * (Number(d.quantity) || 1) * 100) / 100
          : Number(d.amount) || 0;
        const detailAmountConsumption = Math.round(subtotalAmount * 100) / 100;
        const detailAssignedConsumption =
          Math.round(
            Object.values(d.shareAmounts ?? {}).reduce((sum, v) => sum + (Number(v) || 0), 0) * 100,
          ) / 100;
        const detailDiffConsumption = Math.round((detailAmountConsumption - detailAssignedConsumption) * 100) / 100;

        const nonZero = Object.entries(d.shareAmounts ?? {}).filter(([, v]) => Number(v) > 0);
        const summary =
          nonZero.length === 0
            ? null
            : nonZero.length === 1
              ? `由 ${nonZero[0][0]} 全額負擔`
              : `由 ${nonZero.length} 人負擔`;

        const hasDescription = Boolean(d.description?.trim());
        const hasSummary = Boolean(summary);
        const isEditingDescription = editingDescriptionIdx === idx;
        const isEditingDiscount = editingDiscountIdx === idx;
        const showDescriptionRow = alwaysShowDescription || hasDescription || hasSummary || isEditingDescription;

        return (
          <div key={d.id ?? idx} className="panel" style={{ padding: "0.75rem", display: "grid", gap: "0.5rem" }}>
            <div className="expense-detail-edit-grid">
              <div className="expense-detail-edit-name">
                {idx === 0 && <label className="label">名稱</label>}
                <input
                  className="input"
                  style={{ height: "2.35rem" }}
                  placeholder="名稱"
                  value={d.item}
                  onChange={(e) => {
                    const next = [...details] as T[];
                    next[idx] = { ...next[idx], item: e.target.value };
                    onDetailsChange(next);
                  }}
                />
                {showDescriptionRow && (
                  <div style={{ fontSize: "0.78rem", display: "flex", alignItems: "center", gap: "0.35rem", flexWrap: "wrap" }}>
                    {isEditingDescription ? (
                      <input
                        className="input"
                        autoFocus
                        placeholder={descriptionPlaceholder}
                        style={{ height: "2rem", minWidth: "12rem", flex: "1 1 16rem" }}
                        value={d.description ?? ""}
                        onChange={(e) => {
                          const next = [...details] as T[];
                          next[idx] = { ...next[idx], description: e.target.value };2
                          onDetailsChange(next);
                        }}
                        onBlur={() => setEditingDescriptionIdx(null)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === "Escape") setEditingDescriptionIdx(null);
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingDescriptionIdx(idx)}
                        style={{
                          border: "none",
                          background: "transparent",
                          padding: 0,
                          color: hasDescription ? "var(--ink-muted)" : "var(--accent-sky)",
                          fontSize: "0.78rem",
                          cursor: "pointer",
                          textDecoration: hasDescription ? "none" : "underline",
                        }}
                      >
                        {hasDescription ? d.description : `＋${descriptionAddLabel}`}
                      </button>
                    )}
                    {hasSummary && (
                      <>
                        {hasDescription && !isEditingDescription && (
                          <span style={{ color: "var(--ink-muted)" }}>·</span>
                        )}
                        <span style={{ color: "var(--accent-sky)" }}>{summary}</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              <div className="expense-detail-edit-qty">
                {idx === 0 && <label className="label">數量</label>}
                <input
                  className="input"
                  type="number"
                  min={1}
                  step={1}
                  style={{ width: "100%", height: "2.35rem" }}
                  value={d.quantity ?? ""}
                  onChange={(e) => {
                    const q = e.target.value ? Number(e.target.value) : 0;
                    const next = [...details] as T[];
                    const unit = Number(next[idx].unitPrice) || 0;
                    const grossAmount = unit * Math.max(1, Math.round(q));
                    const newAmt = Math.round((grossAmount < 0
                      ? grossAmount
                      : Math.max(0, grossAmount - (Number(next[idx].discount) || 0))) * 100) / 100;
                    next[idx] = {
                      ...next[idx],
                      quantity: Math.max(1, Math.round(q)),
                      amount: newAmt,
                      ...(redistributeSharesOnAmountChange
                        ? { shareAmounts: redistributeSharesForNewAmount(next[idx], newAmt) }
                        : {}),
                    };
                    onDetailsChange(next);
                  }}
                />
              </div>

              <div className="expense-detail-edit-unit">
                {idx === 0 && <label className="label">單價</label>}
                <input
                  className="input"
                  type="number"
                  step="0.01"
                  style={{ width: "100%", height: "2.35rem" }}
                  value={d.unitPrice ?? ""}
                  onChange={(e) => {
                    const p = e.target.value ? Number(e.target.value) : 0;
                    const next = [...details] as T[];
                    const qty = Number(next[idx].quantity) || 1;
                    const grossAmount = p * qty;
                    const newAmt = Math.round((grossAmount < 0
                      ? grossAmount
                      : Math.max(0, grossAmount - (Number(next[idx].discount) || 0))) * 100) / 100;
                    next[idx] = {
                      ...next[idx],
                      unitPrice: Math.round(p * 100) / 100,
                      amount: newAmt,
                      ...(redistributeSharesOnAmountChange
                        ? { shareAmounts: redistributeSharesForNewAmount(next[idx], newAmt) }
                        : {}),
                    };
                    onDetailsChange(next);
                  }}
                />
              </div>

              <div className="expense-detail-edit-subtotal">
                {idx === 0 && <label className="label">小計</label>}
                <div style={{ minHeight: "2.35rem", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "flex-start", fontWeight: 600 }}>
                  <span>{formatCurrency(subtotalAmount, consumptionCurrencyCode)}</span>
                  {!hasNegativeUnitPrice && (d.discount == null ? (
                    <button
                      type="button"
                      onClick={() => {
                        const next = [...details] as T[];
                        next[idx] = { ...next[idx], discount: 0 };
                        onDetailsChange(next);
                        setEditingDiscountIdx(idx);
                      }}
                      style={{
                        border: "none",
                        background: "transparent",
                        padding: 0,
                        color: "var(--accent-sky)",
                        fontSize: "0.72rem",
                        fontWeight: 400,
                        cursor: "pointer",
                      }}
                    >
                      ＋新增折扣
                    </button>
                  ) : isEditingDiscount ? (
                      <input
                        className="input"
                        type="number"
                        min={0}
                        step="0.01"
                        autoFocus
                        aria-label="折扣"
                        style={{ height: "1.8rem", width: "7rem", fontSize: "0.75rem" }}
                        value={d.discount}
                        onChange={(e) => {
                          const discount = Math.round((Number(e.target.value) || 0) * 100) / 100;
                          const next = [...details] as T[];
                          const item = next[idx];
                          const grossAmount = item.unitPrice != null
                            ? (Number(item.unitPrice) || 0) * (Number(item.quantity) || 1)
                            : (Number(item.amount) || 0) + (Number(item.discount) || 0);
                          const newAmount = Math.round(Math.max(0, grossAmount - discount) * 100) / 100;
                          next[idx] = {
                            ...item,
                            discount,
                            amount: newAmount,
                            ...(redistributeSharesOnAmountChange
                              ? { shareAmounts: redistributeSharesForNewAmount(item, newAmount) }
                              : {}),
                          };
                          onDetailsChange(next);
                        }}
                        onBlur={() => setEditingDiscountIdx(null)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === "Escape") setEditingDiscountIdx(null);
                        }}
                      />
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingDiscountIdx(idx)}
                        style={{
                          border: "none",
                          background: "transparent",
                          padding: 0,
                          color: "#8b1e2d",
                          fontSize: "0.72rem",
                          fontWeight: 400,
                          cursor: "pointer",
                        }}
                      >
                        折扣 {formatCurrency(d.discount, consumptionCurrencyCode)}
                      </button>
                    ))}
                </div>
              </div>

              <div className="expense-detail-edit-actions">
                {idx === 0 && <label className="label">操作</label>}
                <div style={{ display: "flex", gap: "0.35rem" }}>
                  <button
                    type="button"
                    onClick={() => setOpenSplitIdx(openSplitIdx === idx ? null : idx)}
                    className="ghost-btn"
                    style={{ padding: "0.35rem", fontSize: "0.95rem", width: "2.2rem", height: "2.2rem" }}
                  >
                    {openSplitIdx === idx ? "➖" : "➕"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemove(idx)}
                    className="ghost-btn"
                    style={{ padding: "0.35rem", fontSize: "0.95rem", width: "2.2rem", height: "2.2rem" }}
                  >
                    ✕
                  </button>
                </div>
              </div>
            </div>

            {/* 拆分明細 */}
            {openSplitIdx === idx && (
              <div style={{ display: "grid", gap: "0.5rem", paddingTop: "0.5rem", borderTop: "1px solid var(--border-light, #f3f3f3)" }}>
                {members.map((m) => {
                  const currentAmount = d.shareAmounts?.[m.name] ?? 0;
                  const checked = currentAmount > 0;
                  return (
                    <div key={m.id} style={{ display: "flex", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                      <label style={{ minWidth: "6rem", fontSize: "0.88rem", display: "inline-flex", alignItems: "center", gap: "0.35rem", cursor: "pointer" }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => handleToggleSplit(idx, m.name, e.target.checked)}
                        />
                        <span>{m.name}</span>
                      </label>
                      <input
                        className="input"
                        type="number"
                        min={0}
                        step="0.1"
                        style={{ width: "8rem" }}
                        value={checked ? currentAmount : ""}
                        disabled={!checked}
                        onChange={(e) => {
                          const val = Math.round((Number(e.target.value) || 0) * 100) / 100;
                          const next = [...details] as T[];
                          next[idx] = {
                            ...next[idx],
                            shareAmounts: { ...next[idx].shareAmounts, [m.name]: val },
                          };
                          onDetailsChange(next);
                          onAfterSplitChange?.(next);
                        }}
                      />
                      <span style={{ fontSize: "0.85rem", color: "var(--ink-muted)" }}>
                        {consumptionCurrencyCode}
                        {consumptionCurrencyCode !== settlementCurrencyCode && (
                          <> / {formatCurrency(convertToSettlementAmount(currentAmount), settlementCurrencyCode)}</>
                        )}
                      </span>
                    </div>
                  );
                })}
                <div style={{ fontSize: "0.88rem", color: "var(--ink-muted)" }}>
                  應分金額：{formatCurrency(detailAmountConsumption, consumptionCurrencyCode)}
                </div>
                {detailDiffConsumption !== 0 && (
                  <div
                    style={{
                      fontSize: "0.82rem",
                      color: detailDiffConsumption > 0 ? "var(--warn, #c97c00)" : "var(--danger)",
                    }}
                  >
                    {detailDiffConsumption > 0
                      ? `尚未分帳：${formatCurrency(detailDiffConsumption, consumptionCurrencyCode)}`
                      : `超分：${formatCurrency(Math.abs(detailDiffConsumption), consumptionCurrencyCode)}`}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
