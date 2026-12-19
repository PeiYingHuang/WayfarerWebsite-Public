"use client";

import { Fragment, use, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AuthGuard } from "@/components/auth-guard";
import { useApp } from "@/components/app-provider";
import { useApi } from "@/lib/use-api";
import { formatCurrency } from "@/lib/format";
import type { CreateExpenseSplitRequest, Expense, ExpenseDetail, UpdateExpenseRequest, ConfigCurrency } from "@/types/domain";
import { type ExpenseCategoryValue, getCategoryLabel } from "@/lib/expense-categories";
import { ExpenseCategoryPicker } from "@/components/expense-category-picker";
import { ExpenseDetailList, type ExpenseDetailDraftItem } from "@/components/expense-detail-list";

type EditableExpenseDetail = Omit<ExpenseDetail, "id" | "expenseId"> & ExpenseDetailDraftItem & {
  id: ExpenseDetail["id"] | string;
  shareAmounts: Record<string, number>;
};

export default function ExpenseDetailPage({ params }: { params: Promise<{ id: string; expenseId: string }> }) {
  const { id: travelId, expenseId } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const from = searchParams.get("from");
  const memberId = searchParams.get("memberId");
  const { ready, travels } = useApp();
  const apiHook = useApi();

  const [currencies, setCurrencies] = useState<ConfigCurrency[]>([]);

  const travel = useMemo(() => travels.find((t) => t.id === travelId), [travels, travelId]);
  const [expense, setExpense] = useState<Expense | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const [dragOrigin, setDragOrigin] = useState({ x: 0, y: 0 });

  // edit state
  const [editing, setEditing] = useState(false);
  const [editPayerMemberId, setEditPayerMemberId] = useState("");
  const [editItemName, setEditItemName] = useState("");
  const [editSettlement, setEditSettlement] = useState(0);
  const [editConsumption, setEditConsumption] = useState(0);
  const [editExchangeRate, setEditExchangeRate] = useState(1);
  const [editCurrencyCode, setEditCurrencyCode] = useState("");
  const [editCategory, setEditCategory] = useState<ExpenseCategoryValue>("Other");
  const [editNote, setEditNote] = useState("");
  const [editExpenseTime, setEditExpenseTime] = useState("");
  const [editSplits, setEditSplits] = useState<{ memberId: string; splitAmount: number }[]>([]);
  const [editDetails, setEditDetails] = useState<EditableExpenseDetail[]>([]);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  function openLightbox(url: string) { setLightboxUrl(url); setScale(1); setPos({ x: 0, y: 0 }); }
  function closeLightbox() { setLightboxUrl(null); setScale(1); setPos({ x: 0, y: 0 }); }

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    setLoading(true);
    apiHook.getExpenseById(expenseId)
      .then((res) => { if (!cancelled) setExpense(res.data); })
      .catch(() => { if (!cancelled) setExpense(null); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [ready, expenseId, apiHook]);

    useEffect(() => {
    if (!ready) return;
    apiHook.fetchCurrencies().then((res) => setCurrencies(res.data)).catch(() => {});
  }, [ready]);

  const handleDelete = async () => {
    const hasReceipts = expense?.receiptUrls && expense.receiptUrls.length > 0;
    const msg = hasReceipts
      ? `確定要刪除「${expense!.itemName}」？此筆花費附有 ${expense!.receiptUrls.length} 張收據，刪除後將一併移除。`
      : `確定要刪除「${expense?.itemName}」？`;
    if (!window.confirm(msg)) return;
    try {
      await apiHook.deleteExpense(expenseId);
      router.push(`/travel/${travelId}/expenses`);
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "刪除失敗，請稍後再試。");
    }
  };

  const allMembers = useMemo(() => {
    if (!travel) return [];
    return [
      ...travel.adults.map((a) => ({ id: a.id, name: a.name })),
      ...travel.children.map((c) => ({ id: c.id, name: c.name })),
    ];
  }, [travel]);

  const settlementCurrencyCode = travel?.settlementCurrencyCode ?? "TWD";
  const consumptionCurrencyCode = expense?.currencyCode || travel?.consumptionCurrencyCode || settlementCurrencyCode;

  function startEdit() {
    if (!expense) return;
    setEditItemName(expense.itemName);
    setEditPayerMemberId(expense.payerMemberId || allMembers[0]?.id || "");
    setEditSettlement(expense.settlementAmount);
    setEditConsumption(expense.consumptionAmount);
    setEditExchangeRate(expense.exchangeRate);
    setEditCurrencyCode(expense.currencyCode || consumptionCurrencyCode);
    setEditCategory((expense.category as ExpenseCategoryValue | null) ?? "Other");
    setEditNote(expense.note ?? "");
    setEditExpenseTime((expense.expenseTime ?? "").slice(0, 16));
    setEditSplits(expense.splits.map((s) => ({ memberId: s.memberId, splitAmount: s.splitAmount })));
    const initialDetails: EditableExpenseDetail[] = (expense.details || []).map((d) => {
      const detailWithOptionalShares = d as ExpenseDetail & {
        shareAmounts?: Record<string, number>;
        detailSplits?: Array<{ memberId?: string; splitAmount?: number }>;
      };
      const shareAmounts: Record<string, number> = { ...(detailWithOptionalShares.shareAmounts ?? {}) };
      if (Object.keys(shareAmounts).length === 0) {
        const splitsRaw = detailWithOptionalShares.detailSplits?? [];
        splitsRaw.forEach((split) => {
          const normalizedSplit = split as {
            memberId?: string;
            MemberId?: string;
            splitAmount?: number;
            SplitAmount?: number;
          };
          const memberId = normalizedSplit.memberId ?? normalizedSplit.MemberId;
          const amount = Number(normalizedSplit.splitAmount ?? normalizedSplit.SplitAmount ?? 0);
          if (!memberId || amount <= 0) return;
          const member = allMembers.find((m) => m.id === memberId);
          if (!member) return;
          shareAmounts[member.name] = Math.round(((shareAmounts[member.name] ?? 0) + amount) * 100) / 100;
        });
      }
      return { ...d, shareAmounts };
    });
    setEditDetails(initialDetails);
    if (!expense.splits || expense.splits.length === 0) {
      recalcEditSplitsFromDetails(initialDetails);
    }
    setSaveError(null);
    setEditing(true);
  }

  function cancelEdit() {
    setEditing(false);
    setSaveError(null);
  }

  function getEditConsumptionAmount() {
    if (editDetails.length === 0) return editConsumption;
    return editDetails.reduce((sum, detail) => sum + (Number(detail.amount) || 0), 0);
  }

  function handleEditDetailsChange(details: EditableExpenseDetail[]) {
    const previousConsumptionAmount = getEditConsumptionAmount();
    const nextConsumptionAmount = details.reduce((sum, detail) => sum + (Number(detail.amount) || 0), 0);
    setEditDetails(details);

    if (details.length === 0 || Math.round(previousConsumptionAmount * 100) === Math.round(nextConsumptionAmount * 100)) return;
    const settlementAmount = consumptionCurrencyCode === settlementCurrencyCode
      ? Math.round(nextConsumptionAmount)
      : Math.round(nextConsumptionAmount * editExchangeRate);
    setEditSettlement(settlementAmount);
  }

  function recalcExchangeRate(newSettlement: number) {
    if (!expense) return;
    setEditSettlement(newSettlement);
    const consumptionAmount = getEditConsumptionAmount();
    if (consumptionAmount > 0 && consumptionCurrencyCode !== settlementCurrencyCode) {
      setEditExchangeRate(Math.round(newSettlement / consumptionAmount * 10000) / 10000);
    }
    // evenly redistribute settlement amount among current split members
    const names = editSplits.map((s) => s.memberId);
    if (names.length > 0) {
      const rounded = Math.round(newSettlement);
      const share = Math.floor(rounded / names.length);
      const remainder = rounded - share * names.length;
      setEditSplits(names.map((id, i) => ({ memberId: id, splitAmount: share + (i === 0 ? remainder : 0) })));
    }
  }

  const convertToSettlementAmount = (value: number) => {
    const rate = editing ? editExchangeRate : (expense?.exchangeRate ?? 1);
    if (!isFinite(rate) || rate <= 0) return value;
    return consumptionCurrencyCode === settlementCurrencyCode ? value : Math.round(value * rate * 100) / 100;
  };

  function recalcEditSplitsFromDetails(details: EditableExpenseDetail[]) {
    const totalConsumption = details.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
    const targetSettlementTotal = Math.round(editSettlement * 100) / 100;

    const itemSettlementAmounts = details.map((detail) => {
      const itemAmount = Number(detail.amount) || 0;
      return totalConsumption > 0
        ? Math.round((itemAmount / totalConsumption) * targetSettlementTotal * 100) / 100
        : 0;
    });

    const nextByMemberId: Record<string, number> = {};
    let remainingSettlement = 0;
    
    details.forEach((detail, idx) => {
      const shares = detail.shareAmounts ?? {};
      const itemShareTotal = Object.values(shares).reduce((sum, value) => sum + (Number(value) || 0), 0);
      if (itemShareTotal > 0) {
        Object.entries(shares).forEach(([name, value]) => {
          const member = allMembers.find((m) => m.name === name);
          if (!member) return;
          const converted = convertToSettlementAmount(Number(value) || 0);
          nextByMemberId[member.id] = Math.round(((nextByMemberId[member.id] || 0) + converted) * 100) / 100;
        });
      } else {
        remainingSettlement += itemSettlementAmounts[idx];
      }
    });

    const baseSplits = editSplits.length > 0
      ? editSplits
      : allMembers.map((m) => ({ memberId: m.id, splitAmount: 0 }));

    if (remainingSettlement > 0 && baseSplits.length > 0) {
      // Use equal base shares (mirrors getSplitShares in new expense page)
      const n = baseSplits.length;
      const roundedRemaining = Math.round(remainingSettlement);
      const exactShare = roundedRemaining / n;
      const allocations = baseSplits.map((s) => ({
        memberId: s.memberId,
        amount: Math.round(exactShare),
      }));
      const allocatedTotal = allocations.reduce((sum, a) => sum + a.amount, 0);
      const roundingDiff = roundedRemaining - allocatedTotal;
      if (roundingDiff !== 0 && allocations.length > 0) {
        allocations[0].amount += roundingDiff;
      }

      allocations.forEach((a) => {
        nextByMemberId[a.memberId] = Math.round(((nextByMemberId[a.memberId] || 0) + a.amount) * 100) / 100;
      });
    }

    const selectedMemberIds = new Set(baseSplits.map((s) => s.memberId));
    const detailMemberIds = Object.keys(nextByMemberId);
    const mergedMemberIds = Array.from(new Set([...selectedMemberIds, ...detailMemberIds]));

    const next = mergedMemberIds
      .map((memberId) => ({
        memberId,
        splitAmount: Math.round((nextByMemberId[memberId] || 0) * 100) / 100,
      }))
      .filter((s) => s.splitAmount > 0 || selectedMemberIds.has(s.memberId));

    if (next.length > 0) {
      const totalSplitAmount = Math.round(next.reduce((sum, s) => sum + s.splitAmount, 0) * 100) / 100;
      const splitDiff = Math.round((targetSettlementTotal - totalSplitAmount) * 100) / 100;
      if (Math.abs(splitDiff) > 0.01) {
        next[0] = {
          ...next[0],
          splitAmount: Math.round((next[0].splitAmount + splitDiff) * 100) / 100,
        };
      }
    }

    setEditSplits(next);
  }

  function addDetail() {
    setEditDetails((prev) => [
      ...prev,
      { id: `new-${Date.now()}`, item: "", quantity: 1, unitPrice: 0, amount: 0, shareAmounts: {} },
    ]);
  }

  function toggleSplitMember(memberId: string) {
    const exists = editSplits.some((s) => s.memberId === memberId);
    let next: { memberId: string; splitAmount: number }[];
    if (exists) {
      next = editSplits.filter((s) => s.memberId !== memberId);
    } else {
      next = [...editSplits, { memberId, splitAmount: 0 }];
    }
    // re-even the amounts
    const rounded = Math.round(editSettlement);
    if (next.length > 0) {
      const share = Math.floor(rounded / next.length);
      const remainder = rounded - share * next.length;
      next = next.map((s, i) => ({ ...s, splitAmount: share + (i === 0 ? remainder : 0) }));
    }
    setEditSplits(next);
  }

  async function handleSave() {
    setSaveError(null);
    setIsSaving(true);
    try {
      const memberIdByName = Object.fromEntries(allMembers.map((member) => [member.name, member.id]));
      let hasInvalidDetailSplitMember = false;
      const payload: UpdateExpenseRequest & {
        payerMemberId: string;
        expenseTime?: string | null;
        itemName?: string;
        details?: Array<{
          id: ExpenseDetail["id"] | string;
          item: string;
          unitPrice: number;
          quantity: number;
          amount: number;
          description?: string;
          detailSplits?: CreateExpenseSplitRequest[];
        }>;
      } = {
        exchangeRate: editExchangeRate,
        settlementAmount: editSettlement,
        consumptionAmount: editConsumption,
        currencyCode: editCurrencyCode,
        category: editCategory,
        note: editNote.trim() || null,
        payerMemberId: editPayerMemberId,
        expenseTime: editExpenseTime || null,
        itemName: editItemName.trim(),
        splits: editSplits,
      };
      if (editing) {
        payload.details = editDetails.map((d) => {
          const detailSplits = Object.entries(d.shareAmounts ?? {})
            .map(([name, splitAmount]) => {
              const amountValue = Math.round((Number(splitAmount) || 0) * 100) / 100;
              if (amountValue <= 0) return null;
              const memberId = memberIdByName[name];
              if (!memberId) {
                hasInvalidDetailSplitMember = true;
                return null;
              }
              return { memberId, splitAmount: amountValue };
            })
            .filter((split): split is CreateExpenseSplitRequest => Boolean(split));

          return {
            id: d.id,
            item: d.item,
            unitPrice: Math.round((d.unitPrice || 0) * 100) / 100,
            quantity: d.quantity ?? 1,
            amount: Math.round((d.amount || 0) * 100) / 100,
            description: d.description ?? "",
            detailSplits: detailSplits.length > 0 ? detailSplits : undefined,
          };
        });
      }
      if (hasInvalidDetailSplitMember) {
        setSaveError("細項分帳成員 ID 不完整，無法更新花費。");
        return;
      }
      await apiHook.updateExpense(expenseId, payload);
      const res = await apiHook.getExpenseById(expenseId);
      setExpense(res.data);
      setEditing(false);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "儲存失敗，請稍後再試。");
    } finally {
      setIsSaving(false);
    }
  }

  if (loading) {
    return (
      <AuthGuard>
        <section><p className="text-muted">載入中…</p></section>
      </AuthGuard>
    );
  }

  if (!travel || !expense) {
    return (
      <AuthGuard>
        <section>
          <h1 className="section-title">找不到花費紀錄</h1>
          <p className="text-muted">此花費不存在或已被移除。</p>
          <Link
            href={from === "member-expense"
              ? `/travel/${travelId}/member-expense${memberId ? `?memberId=${memberId}` : ""}`
              : `/travel/${travelId}/expenses`}
            className="ghost-btn mt"
          >
            {from === "member-expense" ? "← 返回個人花費明細" : "← 返回記帳"}
          </Link>
        </section>
      </AuthGuard>
    );
  }

  const memberMap = Object.fromEntries(allMembers.map((m) => [m.id, m.name]));
  const isForeignCurrency = consumptionCurrencyCode !== settlementCurrencyCode;

  function getDetailPayerSummary(detail: EditableExpenseDetail | ExpenseDetail) {
    if (!detail) return null;
    if ("detailSplits" in detail) {
      const splits = detail.detailSplits ?? [];
      if (splits.length === 0) return null;
      if (splits.length === 1) return `由 ${memberMap[splits[0].memberId] ?? splits[0].memberId} 全額負擔`;
      return `由 ${splits.length} 人負擔`;
    }
    const shares = detail.amount ?? {};
    const nonZero = Object.entries(shares).filter(([, v]) => Number(v) > 0);
    if (nonZero.length === 0) return null;
    if (nonZero.length === 1) return `由 ${nonZero[0][0]} 全額負擔`;
    return `由 ${nonZero.length} 人負擔`;
  }

  const splitTotal = editSplits.reduce((s, v) => s + v.splitAmount, 0);
  const splitDiff = Math.round((editSettlement - splitTotal) * 100) / 100;

  return (
    <AuthGuard>
      <section>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.75rem", flexWrap: "wrap", marginBottom: "1.25rem" }}>
          <div>
            <h1 className="section-title" style={{ marginBottom: "0.25rem" }}>花費明細</h1>
            <p className="text-muted" style={{ margin: 0 }}>{travel.title}</p>
          </div>
          {from === "member-expense" ? (
            <Link href={`/travel/${travelId}/member-expense${memberId ? `?memberId=${memberId}` : ""}`} className="ghost-btn" style={{ fontSize: "0.85rem", padding: "0.3rem 0.75rem" }}>
              ← 返回個人花費明細
            </Link>
          ) : (
            <Link href={`/travel/${travelId}/expenses`} className="ghost-btn" style={{ fontSize: "0.85rem", padding: "0.3rem 0.75rem" }}>
              ← 返回記帳
            </Link>
          )}
        </div>

        <div className="panel">
          {/* 基本資訊 */}
          <div className="row">
            <div>
              <p className="label">項目</p>
              {editing ? (
                <input
                  className="input"
                  value={editItemName}
                  onChange={(e) => setEditItemName(e.target.value)}
                  style={{ marginTop: "0.2rem", maxWidth: "20rem" }}
                />
              ) : (
                <p style={{ margin: "0.2rem 0 0", fontWeight: 600, fontSize: "1.05rem" }}>{expense.itemName}</p>
              )}
            </div>
            <div>
              <p className="label">付款人</p>
              {editing ? (
                <div>
                  <select className="select" value={editPayerMemberId} onChange={(e) => setEditPayerMemberId(e.target.value)}>
                    {allMembers.map((adult, idx) => (
                      <option key={adult.id || `adult-${idx}`} value={adult.id}>{adult.name}</option>
                    ))}
                  </select>
                </div>
              ) : (
                <p style={{ margin: "0.2rem 0 0", fontWeight: 600 }}>{expense.payerName || "–"}</p>
              )}
            </div>
          </div>

          <div className="row mt">
            <div>
              <p className="label">消費金額</p>
              {editing ? (
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginTop: "0.2rem" }}>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    step="1"
                    style={{ width: "8rem" }}
                    value={editConsumption}
                    onChange={(e) => setEditConsumption(Number(e.target.value) || 0)}
                  />
                  <select className="select" value={editCurrencyCode} onChange={(e) => setEditCurrencyCode(e.target.value)}>
                  {currencies.length > 0
                    ? currencies.map((c) => <option key={c.code} value={c.code}>{c.code}({c.symbol ? ` ${c.symbol}` : ""}) — {c.name}</option>)
                    : <option value={editCurrencyCode}>{editCurrencyCode}</option>
                  }
                </select>
                </div>
              ) : (
                <p style={{ margin: "0.2rem 0 0" }}>
                  {formatCurrency(expense.consumptionAmount, consumptionCurrencyCode)}
                </p>
              )}
            </div>
            <div>
              <p className="label">結算金額</p>
              {editing ? (
                <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginTop: "0.2rem" }}>
                  <input
                    className="input"
                    type="number"
                    min={0}
                    step="1"
                    style={{ width: "8rem" }}
                    value={editSettlement}
                    onChange={(e) => recalcExchangeRate(Number(e.target.value) || 0)}
                  />
                  <span style={{ fontSize: "0.85rem", color: "var(--ink-muted)" }}>{settlementCurrencyCode}</span>
                </div>
              ) : (
                <p style={{ margin: "0.2rem 0 0" }}>{formatCurrency(expense.settlementAmount, settlementCurrencyCode)}</p>
              )}
            </div>
          </div>

          <div className="row mt">
            <div>
                  <p className="label">消費時間</p>
                  {editing ? (
                    <input
                      className="input"
                      type="datetime-local"
                      value={editExpenseTime}
                      onChange={(e) => setEditExpenseTime(e.target.value)}
                      style={{ marginTop: "0.2rem", width: "15rem", maxWidth: "100%" }}
                    />
                  ) : (
                    <p style={{ margin: "0.2rem 0 0" }}>{expense.expenseTime?.replace("T", " ").slice(0, 16)}</p>
                  )}
            </div>
            {isForeignCurrency && (
                <div>
                  <p className="label">匯率（1 {consumptionCurrencyCode} = ? {settlementCurrencyCode}）</p>
                  {editing ? (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", marginTop: "0.2rem" }}>
                      <input
                        className="input"
                        type="number"
                        min={0}
                        step="0.0001"
                        style={{ width: "8rem" }}
                        value={editExchangeRate}
                        onChange={(e) => {
                          const rate = Number(e.target.value) || 0;
                          setEditExchangeRate(rate);
                          const consumptionAmount = getEditConsumptionAmount();
                          if (consumptionAmount > 0) {
                            const newSettlement = Math.round(consumptionAmount * rate);
                            setEditSettlement(newSettlement);
                            const rounded = newSettlement;
                            if (editSplits.length > 0) {
                              const share = Math.floor(rounded / editSplits.length);
                              const rem = rounded - share * editSplits.length;
                              setEditSplits(editSplits.map((s, i) => ({ ...s, splitAmount: share + (i === 0 ? rem : 0) })));
                            }
                          }
                        }}
                      />
                    </div>
                  ) : (
                    <p style={{ margin: "0.2rem 0 0" }}>{expense.exchangeRate}</p>
                  )}
                </div>
              )}
          </div>

          <div className="mt">
            <p className="label">花費類別</p>
            {editing ? (
              <ExpenseCategoryPicker value={editCategory} onChange={setEditCategory} />
            ) : (
              <p style={{ margin: "0.2rem 0 0" }}>{getCategoryLabel(expense.category)}</p>
            )}
          </div>
          
          <div className="mt">
            <div>
              <p className="label">備註</p>
              {editing ? (
                <textarea
                  className="input"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  style={{ marginTop: "0.2rem", width: "100%", minHeight: "4rem" }}
                />
              ) : (
                <p style={{ margin: "0.2rem 0 0", whiteSpace: "pre-wrap" }}>{expense.note}</p>
              )}
            </div>
          </div>

          {/* 花費細項 */}
          {(editing || (expense.details && expense.details.length > 0)) && (
            <div className="mt">
              <p className="label">花費細項</p>
              {editing ? (
                // ── 編輯模式 ──
                <ExpenseDetailList
                  details={editDetails}
                  members={allMembers}
                  consumptionCurrencyCode={consumptionCurrencyCode}
                  settlementCurrencyCode={settlementCurrencyCode}
                  convertToSettlementAmount={convertToSettlementAmount}
                  onDetailsChange={handleEditDetailsChange}
                  onAfterSplitChange={recalcEditSplitsFromDetails}
                  descriptionPlaceholder="輸入細項說明"
                  autoOpenLastSplitOnAdd
                />
              ) : (
                // ── 檢視模式 ──
                <table style={{ width: "100%", tableLayout: "fixed", borderCollapse: "collapse", marginTop: "0.4rem", fontSize: "0.88rem" }}>
                  <thead>
                    <tr style={{ borderBottom: "1px solid var(--border)" }}>
                      <th style={{ width: "48%", textAlign: "left", padding: "0.3rem 0.5rem 0.3rem 0", fontWeight: 600, color: "var(--ink-muted)" }}>名稱</th>
                      <th style={{ width: "12%", textAlign: "right", padding: "0.3rem 0.5rem", fontWeight: 600, color: "var(--ink-muted)", whiteSpace: "nowrap" }}>數量</th>
                      <th style={{ width: "18%", textAlign: "right", padding: "0.3rem 0.5rem", fontWeight: 600, color: "var(--ink-muted)", whiteSpace: "nowrap" }}>單價</th>
                      <th style={{ textAlign: "right", padding: "0.3rem 0 0.3rem 0.5rem", fontWeight: 600, color: "var(--ink-muted)" }}>小計</th>
                    </tr>
                  </thead>
                  <tbody>
                    {expense.details.map((d, idx: number) => {
                      const summary = getDetailPayerSummary(d);
                      const descriptionText = d.description?.trim();
                      const hasDescription = Boolean(descriptionText);
                      const hasSummary = Boolean(summary);

                      return (
                        <Fragment key={d.id ?? idx}>
                          <tr style={{ borderBottom: hasDescription || hasSummary ? "none" : "1px solid var(--border-light, #f3f3f3)" }}>
                            <td style={{ width: "48%", padding: "0.35rem 0.5rem 0.35rem 0", verticalAlign: "top" }}>
                              <span>{d.item}</span>
                            </td>
                            <td style={{ width: "12%", textAlign: "right", padding: "0.35rem 0.5rem", whiteSpace: "nowrap" }}>{d.quantity}</td>
                            <td style={{ width: "18%", textAlign: "right", padding: "0.35rem 0.5rem", whiteSpace: "nowrap" }} title={formatCurrency(convertToSettlementAmount(d.unitPrice), settlementCurrencyCode)}>
                              {formatCurrency(d.unitPrice, consumptionCurrencyCode)}
                            </td>
                            <td style={{ textAlign: "right", padding: "0.35rem 0 0.35rem 0.5rem", fontWeight: 600 }} title={formatCurrency(convertToSettlementAmount(d.amount), settlementCurrencyCode)}>
                              {formatCurrency(d.amount, consumptionCurrencyCode)}
                            </td>
                          </tr>
                          {(hasDescription || hasSummary) && (
                            <tr style={{ borderBottom: "1px solid var(--border-light, #f3f3f3)" }}>
                              <td colSpan={4} style={{ padding: "0 0 0.35rem", fontSize: "0.78rem" }}>
                                <div style={{ fontSize: "0.78rem", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                                  {hasDescription && <span style={{ color: "var(--ink-muted)" }}>{d.description}</span>}
                                  {hasDescription && hasSummary && <span style={{ color: "var(--ink-muted)" }}>·</span>}
                                  {hasSummary && <span style={{ color: "var(--accent-sky)" }}>{summary}</span>}
                                </div>
                              </td>
                            </tr>
                          )}
                        </Fragment>
                      );
                    })}
                  </tbody>
                </table>
              )}

              {editing && (
                <div style={{ marginTop: "0.75rem" }}>
                  <button type="button" className="ghost-btn" onClick={addDetail} style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                    + 新增細項
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 分帳明細 */}
          <div className="mt">
            <p className="label">分帳明細</p>
            {editing ? (
              <div style={{ marginTop: "0.4rem" }}>
                {allMembers.map((m) => {
                  const split = editSplits.find((s) => s.memberId === m.id);
                  const checked = !!split;
                  const splitConsumptionAmount = split
                    ? (editSplits.length === 1
                      ? getEditConsumptionAmount()
                      : consumptionCurrencyCode === settlementCurrencyCode || editExchangeRate <= 0
                      ? split.splitAmount
                      : Math.round((split.splitAmount / editExchangeRate) * 100) / 100)
                    : 0;
                  return (
                    <div key={m.id} style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginBottom: "0.4rem" }}>
                      <label style={{ display: "flex", alignItems: "center", gap: "0.35rem", minWidth: "6rem", cursor: "pointer", fontSize: "0.9rem" }}>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleSplitMember(m.id)}
                        />
                        {m.name}
                      </label>
                      {checked && (
                        <>
                          <input
                            className="input"
                            type="number"
                            min={0}
                            step="1"
                            style={{ width: "8rem" }}
                            value={split!.splitAmount}
                            onChange={(e) => {
                              setEditSplits(editSplits.map((s) =>
                                s.memberId === m.id ? { ...s, splitAmount: Math.round(Number(e.target.value) || 0) } : s
                              ));
                            }}
                          />
                          <span style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
                            {settlementCurrencyCode}
                            {consumptionCurrencyCode !== settlementCurrencyCode && editExchangeRate > 0 && (
                              <> / {formatCurrency(splitConsumptionAmount, consumptionCurrencyCode)}</>
                            )}
                          </span>
                        </>
                      )}
                    </div>
                  );
                })}
                {editSplits.length > 1 && splitDiff !== 0 && (
                  <p style={{ margin: "0.2rem 0 0", fontSize: "0.82rem", color: splitDiff > 0 ? "var(--warn, #c97c00)" : "var(--danger)" }}>
                    {splitDiff > 0 ? `尚未分配：${splitDiff}` : `超分：${Math.abs(splitDiff)}`} {settlementCurrencyCode}
                    {consumptionCurrencyCode !== settlementCurrencyCode && editExchangeRate > 0 && (
                      <> / {formatCurrency(Math.round((Math.abs(splitDiff) / editExchangeRate) * 100) / 100, consumptionCurrencyCode)}</>
                    )}
                  </p>
                )}
              </div>
            ) : (
              expense.splits && expense.splits.length > 0 ? (
                <ul className="list" style={{ marginTop: "0.4rem" }}>
                  {expense.splits.map((split, idx) => (
                    <li key={idx} className="list-item" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span>{memberMap[split.memberId] ?? split.memberId}</span>
                      <span style={{ fontWeight: 600 }}>
                        {formatCurrency(split.splitAmount, settlementCurrencyCode)}
                        {consumptionCurrencyCode !== settlementCurrencyCode && expense.exchangeRate > 0 && (
                          <> / {formatCurrency(Math.round((
                            expense.splits.length === 1 ? expense.consumptionAmount : split.splitAmount / expense.exchangeRate) * 100) / 100, consumptionCurrencyCode)}</>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-muted" style={{ marginTop: "0.4rem" }}>無分帳資料。</p>
              )
            )}
          </div>

          {/* 收據 */}
          {expense.receiptUrls && expense.receiptUrls.length > 0 && (
            <div className="mt">
              <p className="label">收據{expense.receiptUrls.length > 1 ? `（${expense.receiptUrls.length} 張）` : ""}</p>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem", marginTop: "0.5rem" }}>
                {expense.receiptUrls.map((url, idx) => (
                  <Image
                    key={idx}
                    src={url}
                    alt={`收據 ${idx + 1}`}
                    width={160}
                    height={120}
                    unoptimized
                    onClick={() => openLightbox(url)}
                    style={{ height: "120px", width: "auto", objectFit: "cover", borderRadius: "var(--radius, 6px)", border: "1px solid var(--border)", cursor: "zoom-in" }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Lightbox */}
          {lightboxUrl && createPortal(
            <div
              onWheel={(e) => {
                e.preventDefault();
                setScale((s) => Math.min(8, Math.max(1, s - e.deltaY * 0.002)));
              }}
              onClick={(e) => { if (e.target === e.currentTarget) closeLightbox(); }}
              style={{ position: "fixed", inset: 0, zIndex: 1000, background: "rgba(0,0,0,0.85)", display: "flex", alignItems: "center", justifyContent: "center", overflow: "hidden", userSelect: "none" }}
            >
              <button
                onClick={closeLightbox}
                style={{ position: "absolute", top: "1rem", right: "1rem", background: "rgba(255,255,255,0.15)", border: "none", color: "#fff", fontSize: "1.4rem", lineHeight: 1, width: "2.2rem", height: "2.2rem", borderRadius: "50%", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1 }}
              >
                ✕
              </button>
              <Image
                src={lightboxUrl}
                alt="收據放大"
                width={1600}
                height={1200}
                unoptimized
                draggable={false}
                onMouseDown={(e) => {
                  e.preventDefault();
                  setDragging(true);
                  setDragOrigin({ x: e.clientX - pos.x, y: e.clientY - pos.y });
                }}
                onMouseMove={(e) => {
                  if (!dragging) return;
                  setPos({ x: e.clientX - dragOrigin.x, y: e.clientY - dragOrigin.y });
                }}
                onMouseUp={() => setDragging(false)}
                onMouseLeave={() => setDragging(false)}
                style={{
                  maxWidth: "90vw",
                  maxHeight: "90vh",
                  objectFit: "contain",
                  borderRadius: "var(--radius, 6px)",
                  transform: `translate(${pos.x}px, ${pos.y}px) scale(${scale})`,
                  transformOrigin: "center",
                  cursor: dragging ? "grabbing" : scale > 1 ? "grab" : "zoom-in",
                  transition: dragging ? "none" : "transform 0.1s ease",
                }}
              />
            </div>,
            document.body
          )}

          {/* 操作按鈕 */}
          {saveError && (
            <p style={{ color: "var(--danger)", fontSize: "0.9rem", margin: "0.75rem 0 0" }}>{saveError}</p>
          )}
          {deleteError && (
            <p style={{ color: "var(--danger)", fontSize: "0.9rem", margin: "0.75rem 0 0" }}>{deleteError}</p>
          )}

          <div style={{ marginTop: "1rem", display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
            <Link
              href={from === "member-expense"
                ? `/travel/${travelId}/member-expense${memberId ? `?memberId=${memberId}` : ""}`
                : `/travel/${travelId}/expenses`}
              className="ghost-btn"
            >
              {from === "member-expense" ? "← 返回個人花費明細" : "← 返回記帳"}
            </Link>
            {editing ? (
              <>
                <button className="cta-btn" type="button" onClick={handleSave} disabled={isSaving}>
                  {isSaving ? "儲存中…" : "儲存"}
                </button>
                <button className="ghost-btn" type="button" onClick={cancelEdit} disabled={isSaving}>
                  取消
                </button>
              </>
            ) : (
              <>
                <button className="ghost-btn" type="button" onClick={startEdit}>
                  編輯
                </button>
                <button
                  className="ghost-btn"
                  type="button"
                  onClick={handleDelete}
                  style={{ color: "var(--danger)", borderColor: "var(--danger)" }}
                >
                  刪除
                </button>
              </>
            )}
          </div>
        </div>
      </section>
    </AuthGuard>
  );
}
