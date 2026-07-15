"use client";

import { use, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useApi } from "@/lib/use-api";
import { useApp } from "@/components/app-provider";
import { ExpenseCategoryIcon } from "@/components/expense-category-picker";
import { EXPENSE_CATEGORIES, getExpenseCategoryMeta, isExpenseCategoryValue } from "@/lib/expense-categories";
import { formatCurrency } from "@/lib/format";
import type { ExpenseSummary, SettlementTransaction } from "@/types/domain";
import { FloatingActionButton } from "@/components/floating-action-button";

function ExpensesTab({
  travelId,
  consumptionCurrencyCode,
  settlementCurrencyCode,
}: {
  travelId: string;
  consumptionCurrencyCode: string;
  settlementCurrencyCode: string;
}) {
  const router = useRouter();
  const { ready } = useApp();
  const apiHook = useApi();

  const [expenses, setExpenses] = useState<ExpenseSummary[]>([]);
  const [settlementTransactions, setSettlementTransactions] = useState<SettlementTransaction[]>([]);
  const [itemNameFilter, setItemNameFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [payerFilter, setPayerFilter] = useState("all");

  // settlement card collapse
  const [settlementOpen, setSettlementOpen] = useState(false);

  useEffect(() => {
    if (!ready) return;
    const fetchData = async () => {
      try {
        const [expensesRes, settlementTransactionsRes] = await Promise.all([
          apiHook.getByTravelId(travelId),
          apiHook.getCalculateSettlements(travelId),
        ]);
        setExpenses(expensesRes.data);
        setSettlementTransactions(settlementTransactionsRes.data);
      } catch (err) {
        console.error("Failed to fetch expenses or settlement transactions:", err);
      }
    };
    fetchData();
  }, [ready, travelId, apiHook]);

  const payerOptions = useMemo(() => {
    const unique = new Set<string>();
    for (const expense of expenses) {
      const payer = expense.payerMemberName?.trim();
      if (payer) unique.add(payer);
    }
    return Array.from(unique);
  }, [expenses]);

  const filteredExpenses = useMemo(() => {
    const keyword = itemNameFilter.trim().toLocaleLowerCase();

    return expenses.filter((expense) => {
      const itemNameMatched =
        keyword.length === 0 || expense.itemName.toLocaleLowerCase().includes(keyword);
      const categoryMatched =
        categoryFilter === "all" || (expense.category?.trim() ?? "") === categoryFilter;
      const payerMatched =
        payerFilter === "all" || (expense.payerMemberName?.trim() ?? "") === payerFilter;

      return itemNameMatched && categoryMatched && payerMatched;
    });
  }, [expenses, itemNameFilter, categoryFilter, payerFilter]);

  const groupedExpenses = useMemo(() => {
    const groupMap = new Map<string, ExpenseSummary[]>();
    const groupOrder: string[] = [];

    for (const expense of filteredExpenses) {
      const dateKey = expense.expenseTime?.slice(0, 10) || "unknown";
      if (!groupMap.has(dateKey)) {
        groupMap.set(dateKey, []);
        groupOrder.push(dateKey);
      }

      groupMap.get(dateKey)!.push(expense);
    }

    return groupOrder.map((dateKey) => ({
      dateKey,
      items: groupMap.get(dateKey) ?? [],
    }));
  }, [filteredExpenses]);

  const totalSettlement = useMemo(
    () => filteredExpenses.reduce((s, e) => s + e.settlementAmount, 0),
    [filteredExpenses],
  );

  const formatExpenseDate = (dateKey: string) => {
    if (dateKey === "unknown") return "日期未明";
    const date = new Date(`${dateKey}T00:00:00`);
    if (Number.isNaN(date.getTime())) return dateKey;
    return new Intl.DateTimeFormat("zh-TW", {
      month: "2-digit",
      day: "2-digit",
      weekday: "short",
    }).format(date);
  };

  return (
    <div>
      {/* ── 分帳結果卡片 ── */}
      {settlementTransactions.length > 0 && (
        <div className="panel" style={{ marginBottom: "1rem" }}>
          <button
            type="button"
            onClick={() => setSettlementOpen((v) => !v)}
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", background: "none", border: "none", cursor: "pointer", padding: 0, textAlign: "left" }}
          >
            <span style={{ fontWeight: 600, fontSize: "0.95rem" }}>分帳結果</span>
            <span style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>{settlementOpen ? "▲" : "▼"}</span>
          </button>
          {settlementOpen && (
            <div style={{ marginTop: "0.75rem" }}>
              {settlementTransactions.length === 0 ? (
                <p className="ok" style={{ margin: 0, fontWeight: 600 }}>✓ 帳目已平，無需補款。</p>
              ) : (
                <ul className="list" style={{ margin: 0 }}>
                  {settlementTransactions.map((s, idx) => (
                    <li key={idx} className="list-item">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.5rem", flexWrap: "wrap" }}>
                        <p style={{ margin: 0 }}>
                          <strong>{s.fromMemberName}</strong>
                          <span style={{ color: "var(--ink-muted)", margin: "0 0.35rem" }}>→</span>
                          <strong>{s.toMemberName}</strong>
                        </p>
                        <span style={{ fontWeight: 700, color: "var(--danger)" }}>
                          {formatCurrency(s.amount, settlementCurrencyCode)}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      )}

      {/* ── 花費紀錄清單 ── */}
      <div className="panel">
        <h3 style={{ margin: "0 0 0.75rem" }}>花費紀錄</h3>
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
          <select
            value={payerFilter}
            onChange={(e) => setPayerFilter(e.target.value)}
            aria-label="篩選付款者"
            className="select"
          >
            <option value="all">全部</option>
            {payerOptions.map((payer) => (
              <option key={payer} value={payer}>
                {payer}
              </option>
            ))}
          </select>
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", gap: "0.75rem", flexWrap: "wrap" }}>
        <p className="text-muted" style={{ margin: 0, fontSize: "0.9rem" }}>
          {filteredExpenses.length} / {expenses.length} 筆花費
          {filteredExpenses.length > 0 && <>·共 {formatCurrency(totalSettlement, settlementCurrencyCode)}</>}
        </p>
        </div>
        {expenses.length === 0 ? (
          <p className="text-muted">尚無花費。</p>
        ) : filteredExpenses.length === 0 ? (
          <p className="text-muted">查無符合條件的花費。</p>
        ) : (
          <div style={{ display: "grid", gap: "1rem" }}>
            {groupedExpenses.map((group) => (
              <div key={group.dateKey}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.5rem" }}>
                  <span style={{ fontSize: "0.85rem", fontWeight: 700, color: "var(--ink-muted)", whiteSpace: "nowrap" }}>
                    {formatExpenseDate(group.dateKey)}
                  </span>
                  <div style={{ flex: 1, height: 1, background: "var(--border-color)" }} />
                </div>
                <ul className="list">
                  {group.items.map((expense, idx) => (
                    <li key={expense.id || `expense-${group.dateKey}-${idx}`} className="list-item" style={{ padding: 0 }}>
                      {(() => {
                        const categoryMeta = getExpenseCategoryMeta(expense.category);
                        return (
                      <div className="expense-row" style={{ display: "flex", alignItems: "center", gap: "0.5rem", padding: "0.75rem 1rem" }}>
                        <Link
                          href={`/travel/${travelId}/expense/${expense.id}`}
                          className="expense-link"
                          style={{ flex: 1, minWidth: 0, display: "flex", alignItems: "center", textDecoration: "none", color: "inherit", gap: "0.6rem" }}
                        >
                          {isExpenseCategoryValue(expense.category) ? (
                            <span
                              aria-hidden="true"
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                width: "2.1rem",
                                height: "2.1rem",
                                borderRadius: "10px",
                                background: categoryMeta?.background ?? "var(--surface-2, #f7f7f7)",
                                color: categoryMeta?.color ?? "var(--ink-muted)",
                                flexShrink: 0,
                              }}
                            >
                              <ExpenseCategoryIcon category={expense.category} />
                            </span>
                          ) : null}
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <p style={{ margin: 0, fontWeight: 600 }}>{expense.itemName}</p>
                            <p className="text-muted" style={{ margin: "0.15rem 0 0", fontSize: "0.83rem" }}>
                              <span>{expense.expenseTime?.slice(11, 16)}</span>
                              {expense.payerMemberName && (
                                <>
                                  <span style={{ fontSize: "1rem", lineHeight: 0 }}>·</span>
                                  <span style={{
                                    background: "var(--surface-2, #f0f0f0)",
                                    padding: "0.1rem 0.4rem",
                                    borderRadius: "4px",
                                    fontSize: "0.75rem",
                                    color: "var(--ink-main, #333)"
                                  }}>
                                    {expense.payerMemberName} 先付
                                  </span>
                                </>
                              )}
                              {expense.splitMemberNumber > 0 && (
                                <>
                                  <span style={{ fontSize: "1rem", lineHeight: 0 }}>·</span>
                                  <span style={{
                                    background: "var(--surface-2, #f0f0f0)",
                                    padding: "0.1rem 0.4rem",
                                    borderRadius: "4px",
                                    fontSize: "0.75rem",
                                    color: "var(--ink-main, #333)"
                                  }}>
                                    {expense.splitMemberNumber} 人分
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </Link>
                        <div className="expense-secondary">
                          <div className="expense-amount">
                            <span style={{ fontSize: "0.88rem" }}>
                              {formatCurrency(expense.consumptionAmount, expense.currencyCode)}
                              {expense.currencyCode !== settlementCurrencyCode && (
                                <span className="text-muted"> ≈ {formatCurrency(expense.settlementAmount, settlementCurrencyCode)}</span>
                              )}
                            </span>
                          </div>
                        <button type="button" className="ghost-btn expense-delete-btn" style={{ padding: "0.45rem 0.75rem", whiteSpace: "nowrap" }}
                          onClick={async () => {
                            if (!window.confirm(`確定要刪除「${expense.itemName}」？`)) return;
                            try {
                              await apiHook.deleteExpense(expense.id);
                              const [expensesRes, calculationRes] = await Promise.all([
                                apiHook.getByTravelId(travelId),
                                apiHook.getCalculateSettlements(travelId),
                              ]);
                              setExpenses(expensesRes.data);
                              setSettlementTransactions(calculationRes.data);
                            } catch (err) {
                              console.error("Failed to delete expense:", err);
                            }
                          }}>
                          刪除
                        </button>
                        </div>
                      </div>
                        );
                      })()}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      <FloatingActionButton onClick={() => router.push(`/travel/${travelId}/expenses/new`)} label="新增花費" />
    </div>
  );
}

export default function ExpensesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { travels } = useApp();
  const travel = travels.find((t) => t.id === id);
  if (!travel) return null;
  return (
    <ExpensesTab
      travelId={id}
      consumptionCurrencyCode={travel.consumptionCurrencyCode ?? ""}
      settlementCurrencyCode={travel.settlementCurrencyCode ?? ""}
    />
  );
}
