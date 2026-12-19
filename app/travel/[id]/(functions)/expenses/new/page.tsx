"use client";

import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useApi } from "@/lib/use-api";
import { useApp } from "@/components/app-provider";
import { formatCurrency } from "@/lib/format";
import type { AdultMember, ConfigCurrency } from "@/types/domain";
import { type ExpenseCategoryValue } from "@/lib/expense-categories";
import { ExpenseCategoryPicker } from "@/components/expense-category-picker";
import { ExpenseDetailList, type ExpenseDetailDraftItem } from "@/components/expense-detail-list";

type ExpenseItemDraft = ExpenseDetailDraftItem;

function NewExpensePage({
  travelId,
  adults,
  consumptionCurrencyCode,
  settlementCurrencyCode,
}: {
  travelId: string;
  adults: AdultMember[];
  consumptionCurrencyCode: string;
  settlementCurrencyCode: string;
}) {
  const router = useRouter();
  const { ready, session } = useApp();
  const apiHook = useApi();

  const [currencies, setCurrencies] = useState<ConfigCurrency[]>([]);

  // form state
  const [payerName, setPayerName] = useState("");
  const [expItemName, setExpItemName] = useState("");
  const [amount, setAmount] = useState(0);
  const [currency, setCurrency] = useState(consumptionCurrencyCode);
  const [exchangeRate, setExchangeRate] = useState(1);
  const [rateLoading, setRateLoading] = useState(false);
  const [amountSettlement, setAmountSettlement] = useState(0);
  const exchangeRateRequestIdRef = useRef(0);
  const settlementAmountManualRef = useRef(false);
  const [expenseTime, setExpenseTime] = useState("");
  const [category, setCategory] = useState<ExpenseCategoryValue>("Other");
  const [note, setNote] = useState("");
  const [receiptPreview, setReceiptPreview] = useState("");
  const [receiptFiles, setReceiptFiles] = useState<File[]>([]);
  const [isReceiptDragging, setIsReceiptDragging] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrError, setOcrError] = useState<string | null>(null);
  const [ocrItemsOpen, setOcrItemsOpen] = useState(false);
  const [ocrItemDrafts, setOcrItemDrafts] = useState<ExpenseItemDraft[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  function syncTotalFromItems(items: ExpenseItemDraft[]) {
    const total = items.reduce((sum, it) => sum + (it.amount ?? 0), 0);
    setAmount(Math.round(total * 100) / 100);
  }

  function addExpenseItemDraft() {
    const next = [...ocrItemDrafts, { item: "", description: "", quantity: 1, unitPrice: 0, amount: 0, shareAmounts: {} }];
    setOcrItemDrafts(next);
    setOcrItemsOpen(true);
  }

  function removeExpenseItemDraft(idx: number) {
    const next = ocrItemDrafts.filter((_, i) => i !== idx);
    setOcrItemDrafts(next);
    syncTotalFromItems(next);
  }

  function addReceiptFiles(files: File[]) {
    if (files.length === 0) return;
    setReceiptFiles((prev) => {
      const next = [...prev];
      files.forEach((file) => {
        const duplicate = next.some((existing) =>
          existing.name === file.name &&
          existing.size === file.size &&
          existing.lastModified === file.lastModified,
        );
        if (!duplicate) {
          next.push(file);
        }
      });
      setReceiptPreview(next.length === 1 ? next[0].name : `${next.length} 張收據`);
      return next;
    });
  }

  function removeReceiptFile(idx: number) {
    setReceiptFiles((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setReceiptPreview(next.length === 0 ? "" : next.length === 1 ? next[0].name : `${next.length} 張收據`);
      return next;
    });
  }

  const payersOnly = useMemo(() => adults.filter((a) => a.isPayer !== false), [adults]);
  const defaultPayerName = payersOnly.some((adult) => adult.name === session?.traveller.name)
    ? session?.traveller.name
    : payersOnly[0]?.name || "";
  const activePayerName = payerName || defaultPayerName;
  const allAdultNames = useMemo(() => payersOnly.map((a) => a.name), [payersOnly]);
  const [splitAmong, setSplitAmong] = useState<string[]>(allAdultNames);
  const [splitShares, setSplitShares] = useState<Record<string, number>>({});

  const getSplitShares = (total: number, names: string[]) => {
    if (names.length === 0) return {};
    const roundedTotal = Math.round(total);
    const exactShare = roundedTotal / names.length;
    const shares = names.map((name) => [name, Math.round(exactShare)] as const);
    const sum = shares.reduce((acc, [, value]) => acc + value, 0);
    const remainder = roundedTotal - sum;
    if (remainder !== 0) {
      shares[0] = [shares[0][0], shares[0][1] + remainder];
    }
    return Object.fromEntries(shares);
  };

  const convertToSettlementAmount = useCallback((value: number) =>
    currency === settlementCurrencyCode
      ? value
      : Math.round(value * exchangeRate * 100) / 100,
  [currency, settlementCurrencyCode, exchangeRate]);

  useEffect(() => {
    if (splitAmong.length === 0) { setSplitShares({}); return; }
    if (ocrItemDrafts.length === 0) {
      setSplitShares(getSplitShares(amountSettlement, splitAmong));
      return;
    }

    // 計算細項中已分帳的金額
    const itemSettlementAmounts = ocrItemDrafts.map((item) => {
      const itemAmt = item.amount ?? 0;
      return amount > 0
        ? Math.round((itemAmt / amount) * amountSettlement * 100) / 100
        : 0;
    });

    const aggregatedShares: Record<string, number> = {};
    let remainingSettlement = 0;

    ocrItemDrafts.forEach((item, idx) => {
      const shareAmounts = item.shareAmounts ?? {};
      const itemShareTotal = Object.values(shareAmounts).reduce((sum, value) => sum + (value || 0), 0);
      if (itemShareTotal > 0) {
        const validShares = Object.entries(shareAmounts).filter(([, value]) => (Number(value) || 0) > 0);
        const itemSettlement = itemSettlementAmounts[idx] ?? 0;
        let assignedSettlement = 0;

        validShares.forEach(([name, value], shareIdx) => {
          const ratio = (Number(value) || 0) / itemShareTotal;
          const rawAmount = Math.round(itemSettlement * ratio * 100) / 100;
          const allocated = shareIdx === validShares.length - 1
            ? Math.round((itemSettlement - assignedSettlement) * 100) / 100
            : rawAmount;
          assignedSettlement = Math.round((assignedSettlement + allocated) * 100) / 100;
          aggregatedShares[name] = Math.round(((aggregatedShares[name] || 0) + allocated) * 100) / 100;
        });
      } else {
        remainingSettlement += itemSettlementAmounts[idx];
      }
    });

    if (remainingSettlement > 0) {
      const remainingNames = splitAmong.filter((name) => {
        const baseAmount = getSplitShares(amountSettlement, splitAmong)[name];
        return (baseAmount ?? 0) > 0;
      });

      if (remainingNames.length > 0) {
        const baseSplits = getSplitShares(amountSettlement, splitAmong);
        const remainingBaseTotal = remainingNames.reduce((sum, name) => sum + (baseSplits[name] ?? 0), 0);

        if (remainingBaseTotal > 0) {
          remainingNames.forEach((name) => {
            const sharePercentage = (baseSplits[name] ?? 0) / remainingBaseTotal;
            const shareAmount = Math.round(remainingSettlement * sharePercentage * 100) / 100;
            aggregatedShares[name] = (aggregatedShares[name] || 0) + shareAmount;
          });
        }
      }
    }

    const normalizedShares = Object.fromEntries(
      Object.entries(aggregatedShares).map(([name, value]) => [name, Math.round(value)])
    ) as Record<string, number>;

    if (Object.keys(normalizedShares).length === 0) {
      setSplitShares(getSplitShares(amountSettlement, splitAmong));
      return;
    }

    const normalizedTotal = Object.values(normalizedShares).reduce((sum, value) => sum + value, 0);
    const normalizedDiff = Math.round(amountSettlement - normalizedTotal);
    if (normalizedDiff !== 0 && splitAmong.length > 0) {
      const firstName = splitAmong[0];
      normalizedShares[firstName] = (normalizedShares[firstName] ?? 0) + normalizedDiff;
    }

    setSplitShares(normalizedShares);
  }, [splitAmong, amountSettlement, ocrItemDrafts, amount, convertToSettlementAmount]);

  useEffect(() => { setSplitAmong(allAdultNames); }, [allAdultNames]);

  useEffect(() => {
    if (!ready) return;
    apiHook.fetchCurrencies().then((res) => setCurrencies(res.data)).catch(() => {});
  }, [ready]);

  const loadExchangeRate = useCallback(async (code: string) => {
    const requestId = ++exchangeRateRequestIdRef.current;
    if (code === settlementCurrencyCode) { setExchangeRate(1); return; }
    setRateLoading(true);
    try {
      const res = await apiHook.fetchExchangeRate(code, settlementCurrencyCode);
      if (requestId === exchangeRateRequestIdRef.current) {
        setExchangeRate(res.data.rate);
      }
    } catch {
      // keep current value
    } finally {
      setRateLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settlementCurrencyCode]);

  useEffect(() => {
    settlementAmountManualRef.current = false;
    loadExchangeRate(currency);
  }, [currency, loadExchangeRate]);

  useEffect(() => {
    if (amount <= 0 || settlementAmountManualRef.current) return;
    const settlementAmount = currency === settlementCurrencyCode
      ? amount
      : Math.round(amount * exchangeRate);
    setAmountSettlement(settlementAmount);
  }, [amount, exchangeRate, currency, settlementCurrencyCode]);

  const handleAddExpense = async () => {
    if (!activePayerName || !expItemName || amount <= 0) return;
    const payer = adults.find((adult) => adult.name === activePayerName);
    if (!payer?.id) {
      setSaveError("無法取得付款人成員 ID，請確認旅程資料是否已同步。");
      return;
    }
    const memberIdByName = Object.fromEntries(adults.map((adult) => [adult.name, adult.id]));

    const selectedNames = splitAmong.length > 0 ? splitAmong : allAdultNames;
    const allRequestedNames = new Set(selectedNames);
    ocrItemDrafts.forEach((item) => {
      Object.keys(item.shareAmounts ?? {}).forEach((name) => {
        if (name.trim()) allRequestedNames.add(name);
      });
    });
    const requestedNames = Array.from(allRequestedNames);

    const itemSettlementAmounts = ocrItemDrafts.map((item) => {
      const itemAmt = item.amount ?? 0;
      return amount > 0
        ? Math.round((itemAmt / amount) * amountSettlement * 100) / 100
        : 0;
    });

    const aggregatedShares: Record<string, number> = {};
    let remainingSettlement = 0;

    ocrItemDrafts.forEach((item, idx) => {
      const shareAmounts = item.shareAmounts ?? {};
      const itemShareTotal = Object.values(shareAmounts)
        .reduce((sum, value) => sum + (Number(value) || 0), 0);

      if (itemShareTotal > 0) {
        const validShares = Object.entries(shareAmounts)
          .filter(([, value]) => (Number(value) || 0) > 0);
        const itemSettlement = itemSettlementAmounts[idx] ?? 0;

        // 步驟 1：用整數分配（以分為單位，避免浮點）
        const totalCents = Math.round(itemSettlement * 100);

        // 步驟 2：計算每人的 floor 值與 remainder
        const allocations = validShares.map(([name, value]) => {
          const ratio = (Number(value) || 0) / itemShareTotal;
          const exact = totalCents * ratio;
          return { name, floor: Math.floor(exact), remainder: exact - Math.floor(exact) };
        });

        // 步驟 3：計算還剩幾分要分配
        const floorSum = allocations.reduce((sum, a) => sum + a.floor, 0);
        let leftover = totalCents - floorSum; // 一定是正整數

        // 步驟 4：remainder 大的人優先得到 +1 分
        allocations
          .slice()
          .sort((a, b) => b.remainder - a.remainder)
          .forEach(a => {
            if (leftover > 0) { a.floor += 1; leftover--; }
          });

        // 步驟 5：轉回元，累加
        allocations.forEach(({ name, floor }) => {
          const allocated = floor / 100;
          aggregatedShares[name] = Math.round(((aggregatedShares[name] || 0) + allocated) * 100) / 100;
        });
      } else {
        remainingSettlement += itemSettlementAmounts[idx];
      }
    });

    if (remainingSettlement > 0) {
      const baseSplitShares = getSplitShares(amountSettlement, selectedNames);
      const remainingNames = selectedNames.filter((name) => (baseSplitShares[name] ?? 0) > 0);
      if (remainingNames.length === 0) {
        setSaveError("請為未設定細項分帳的品項選擇至少一位分帳成員。");
        return;
      }
      const remainingBaseTotal = remainingNames.reduce((sum, name) => sum + (baseSplitShares[name] ?? 0), 0);
      if (remainingBaseTotal <= 0) {
        setSaveError("無效的分帳配置，請檢查分帳金額。");
        return;
      }

      const allocated = remainingNames.map((name) => {
        const sharePercentage = (baseSplitShares[name] ?? 0) / remainingBaseTotal;
        const shareAmount = Math.round(remainingSettlement * sharePercentage * 100) / 100;
        return [name, shareAmount] as const;
      });
      const allocatedTotal = allocated.reduce((sum, [, value]) => sum + value, 0);
      const roundingDiff = Math.round((remainingSettlement - allocatedTotal) * 100) / 100;
      if (roundingDiff !== 0) {
        allocated[0] = [allocated[0][0], allocated[0][1] + roundingDiff];
      }
      allocated.forEach(([name, value]) => {
        aggregatedShares[name] = (aggregatedShares[name] || 0) + value;
      });
    }

    if (Object.keys(aggregatedShares).length === 0 && selectedNames.length > 0) {
      const baseSplitShares = getSplitShares(amountSettlement, selectedNames);
      Object.entries(baseSplitShares).forEach(([name, value]) => {
        aggregatedShares[name] = value;
      });
    }

    const splitRequests = requestedNames
      .map((name) => {
        const member = adults.find((adult) => adult.name === name);
        return member?.id
          ? { memberId: member.id, splitAmount: Math.round(aggregatedShares[name] || 0) }
          : null;
      })
      .filter((item): item is { memberId: string; splitAmount: number } => Boolean(item));

    if (splitRequests.length !== requestedNames.length) {
      setSaveError("分帳成員 ID 不完整，無法建立後端花費。");
      return;
    }

    const totalSplitAmount = splitRequests.reduce((sum, split) => sum + split.splitAmount, 0);
    const splitAmountDiff = Math.round(amountSettlement - totalSplitAmount);
    if (splitAmountDiff !== 0 && splitRequests.length > 0) {
      splitRequests[0].splitAmount = Math.round(splitRequests[0].splitAmount + splitAmountDiff);
    }

    let hasInvalidDetailSplitMember = false;
    const details = ocrItemDrafts.map((item) => {
      const quantity = item.quantity != null ? Math.max(1, Math.round(item.quantity)) : 1;
      const detailSplits = Object.entries(item.shareAmounts ?? {})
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
        .filter((split): split is { memberId: string; splitAmount: number } => Boolean(split));
      return {
        item: item.item,
        unitPrice: item.discount != null
          ? Math.round((Number(item.amount ?? 0) / quantity) * 100) / 100
          : item.unitPrice != null
          ? Math.round(Number(item.unitPrice) * 100) / 100
          : item.quantity && item.amount
            ? Math.round(item.amount / item.quantity * 100) / 100
            : item.amount ?? 0,
        quantity,
        amount: item.amount ?? 0,
        description: (item.description ?? "").trim(),
        detailSplits,
      };
    });

    if (hasInvalidDetailSplitMember) {
      setSaveError("細項分帳成員 ID 不完整，無法建立後端花費。");
      return;
    }

    const payload = {
      travelId,
      payerMemberId: payer.id,
      itemName: expItemName,
      consumptionAmount: amount,
      currencyCode: currency,
      exchangeRate,
      settlementAmount: amountSettlement,
      expenseTime: expenseTime || null,
      category,
      note,
      receiptUrl: null,
      itineraryDetailId: null,
      details,
      splits: splitRequests,
    };

    setIsSaving(true);
    setSaveError(null);
    try {
      await apiHook.createExpense(payload, receiptFiles.length > 0 ? receiptFiles : undefined);
      router.push(`/travel/${travelId}/expenses`);
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "新增花費失敗，請稍後再試。");
    } finally {
      setIsSaving(false);
    }
  };

  const handleRunOcr = async () => {
    if (receiptFiles.length === 0) return;
    setOcrError(null);
    setOcrLoading(true);
    try {
      const envelope = await apiHook.parseReceipt(receiptFiles, currency);
      const data = envelope.data;
      if (data.expenseTime) setExpenseTime(data.expenseTime);
      if (data.totalAmount != null) setAmount(Number(data.totalAmount));
      if (data.merchantName) setExpItemName(data.merchantName);
      if (data.items && data.items.length > 0) {
        const nextItems = data.items.map((it) => {
          const quantity = it.quantity != null ? Math.max(1, Math.round(Number(it.quantity) || 1)) : 1;
          const normalizedAmount = Math.round((Number(it.amount) || 0) * 100) / 100;
          const normalizedUnitPrice = Math.round((normalizedAmount / quantity) * 100) / 100;
          const discount = it.discount != null
            ? Math.round(Number(it.discount) * 100) / 100
            : null;
          return {
            item: it.name,
            description: it.description ?? "",
            quantity,
            unitPrice: normalizedUnitPrice,
            discount,
            amount: Math.round((normalizedAmount < 0
              ? normalizedAmount
              : Math.max(0, normalizedAmount - (discount ?? 0))) * 100) / 100,
            shareAmounts: {},
          };
        });
        setOcrItemDrafts(nextItems);
        syncTotalFromItems(nextItems);
        setOcrItemsOpen(false);
      }
    } catch (err) {
      setOcrError(err instanceof Error ? err.message : "OCR 失敗");
    } finally {
      setOcrLoading(false);
    }
  };

  return (
    <>
      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>

      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1.5rem", gap: "0.75rem", flexWrap: "wrap" }}>
        <h1 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 700 }}>新增花費</h1>
        <Link href={`/travel/${travelId}/expenses`} style={{ color: "var(--ink-muted)", textDecoration: "none", fontSize: "1.5rem" }}>
          ✕
        </Link>
      </div>

      <div style={{ position: "relative" }}>
        {ocrLoading && (
          <div style={{ position: "fixed", inset: 0, zIndex: 10, background: "rgba(255,255,255,0.75)", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.6rem", fontSize: "0.95rem", color: "var(--ink-muted)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" style={{ animation: "spin 0.8s linear infinite" }}><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>
            辨識中…
          </div>
        )}

        <div>
          <label className="label">上傳收據照片</label>
          <div
            onDragOver={(e) => {
              e.preventDefault();
              if (!ocrLoading) setIsReceiptDragging(true);
            }}
            onDragLeave={() => setIsReceiptDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsReceiptDragging(false);
              if (ocrLoading) return;
              const files = Array.from(e.dataTransfer.files ?? []).filter((file) => file.type.startsWith("image/"));
              addReceiptFiles(files);
              setOcrError(null);
            }}
            style={{
              border: `1px dashed ${isReceiptDragging ? "var(--primary)" : "var(--border-strong)"}`,
              borderRadius: "var(--radius, 6px)",
              padding: "0.75rem",
              background: isReceiptDragging ? "var(--primary-ghost)" : "var(--bg-base)",
              transition: "all 0.15s ease",
            }}
          >
            <input
              className="input"
              type="file"
              accept="image/*"
              multiple
              disabled={ocrLoading}
              onChange={(e) => {
                const files = e.target.files ? Array.from(e.target.files) : [];
                if (files.length === 0) return;
                addReceiptFiles(files);
                setOcrError(null);
                e.currentTarget.value = "";
              }}
            />
            {!ocrLoading && receiptFiles.length > 0 && (
              <div style={{ marginTop: "0.65rem", display: "grid", gap: "0.45rem" }}>
                <p className="text-muted" style={{ margin: 0 }}>
                  已選擇：{receiptFiles.length} 張收據
                </p>
                <div style={{ display: "grid", gap: "0.4rem" }}>
                  {receiptFiles.map((file, idx) => (
                    <div
                      key={`${file.name}-${file.size}-${file.lastModified}`}
                      style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.6rem", padding: "0.55rem 0.7rem", borderRadius: "10px", background: "var(--bg-card)", border: "1px solid var(--border)" }}
                    >
                      <span style={{ minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {file.name}
                      </span>
                      <button
                        type="button"
                        className="ghost-btn"
                        disabled={ocrLoading}
                        onClick={() => removeReceiptFile(idx)}
                        style={{ padding: "0.35rem 0.6rem", whiteSpace: "nowrap" }}
                      >
                        移除
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {!ocrLoading && receiptFiles.length === 0 && (
              <p className="text-muted" style={{ margin: "0.65rem 0 0" }}>
                可直接拖曳圖片到這裡，或點選下方選檔後再按「開始收據辨識」。
              </p>
            )}
          </div>
          <button
            type="button"
            className="ghost-btn"
            disabled={ocrLoading || receiptFiles.length === 0}
            onClick={handleRunOcr}
            style={{ marginTop: "0.5rem" }}
          >
            {ocrLoading ? "辨識中…" : "開始收據辨識"}
          </button>
          {ocrError && <p style={{ color: "var(--danger)", fontSize: "0.85rem", margin: "0.25rem 0 0" }}>{ocrError}</p>}
        </div>

        <div className="mt" style={{ border: "1px solid var(--border)", borderRadius: "var(--radius, 6px)", overflow: "hidden" }}>
          <button
            type="button"
            onClick={() => setOcrItemsOpen((v) => !v)}
            style={{ display: "flex", justifyContent: "space-between", alignItems: "center", width: "100%", padding: "0.6rem 0.85rem", background: "var(--surface-2, #f7f7f7)", border: "none", cursor: "pointer", fontSize: "0.875rem", fontWeight: 600 }}
          >
            <span>收據細項（{ocrItemDrafts.length} 項）</span>
            <span style={{ fontSize: "0.75rem", color: "var(--ink-muted)" }}>{ocrItemsOpen ? "▲" : "▼"}</span>
          </button>
          {ocrItemsOpen && (
            <div style={{ padding: "0.75rem" }}>
              {ocrItemDrafts.length === 0 && (
                <p className="text-muted" style={{ margin: "0 0 0.6rem" }}>尚未新增細項，請點選下方按鈕新增。</p>
              )}
              <ExpenseDetailList
                details={ocrItemDrafts}
                members={payersOnly}
                consumptionCurrencyCode={currency}
                settlementCurrencyCode={settlementCurrencyCode}
                convertToSettlementAmount={convertToSettlementAmount}
                onDetailsChange={(next) => { setOcrItemDrafts(next); syncTotalFromItems(next); }}
                descriptionPlaceholder="中文名稱"
                descriptionAddLabel="新增中文名稱"
                alwaysShowDescription
                redistributeSharesOnAmountChange
              />
              <button
                type="button"
                className="ghost-btn"
                onClick={addExpenseItemDraft}
                style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem", marginTop: "0.2rem" }}
              >
                + 新增細項
              </button>
            </div>
          )}
        </div>

        <div className="row mt">
          <div>
            <label className="label">付款人</label>
            <select className="select" value={activePayerName} onChange={(e) => setPayerName(e.target.value)}>
              {payersOnly.map((adult, idx) => (
                <option key={adult.id || `adult-${idx}`} value={adult.name}>{adult.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">消費時間</label>
            <input className="input" type="datetime-local" value={expenseTime} onChange={(e) => setExpenseTime(e.target.value)} />
          </div>
        </div>

        <div className="row mt">
          <div>
            <label className="label">項目</label>
            <input className="input" value={expItemName} onChange={(e) => setExpItemName(e.target.value)} />
          </div>
        </div>

        <div className="mt">
          <label className="label">花費類別</label>
          <ExpenseCategoryPicker value={category} onChange={setCategory} />
        </div>

        <div className="row mt">
          <div>
            <label className="label">總金額</label>
            <input className="input" type="number" min={0} step="1" value={amount} onChange={(e) => setAmount(Number(e.target.value) || 0)} />
          </div>
          <div>
            <label className="label">幣別</label>
            <select className="select" value={currency} onChange={(e) => setCurrency(e.target.value)}>
              {currencies.length > 0
                ? currencies.map((c) => <option key={c.code} value={c.code}>{c.code}({c.symbol ? ` ${c.symbol}` : ""}) — {c.name}</option>)
                : <option value={currency}>{currency}</option>
              }
            </select>
          </div>
          {currency !== settlementCurrencyCode && (
            <div>
              <label className="label">
                換算{settlementCurrencyCode}
                {exchangeRate > 0 && !rateLoading && (
                  <span className="text-muted" style={{ fontWeight: 400, marginLeft: "0.4rem" }}>（1 {currency} = {exchangeRate} {settlementCurrencyCode}）</span>
                )}
                {rateLoading && <span className="text-muted" style={{ fontWeight: 400, marginLeft: "0.4rem" }}>更新中…</span>}
              </label>
              <input className="input" type="number" min={0} step="1" value={amountSettlement}
                onChange={(e) => {
                  const val = Math.round(Number(e.target.value));
                  exchangeRateRequestIdRef.current += 1;
                  settlementAmountManualRef.current = true;
                  setAmountSettlement(val);
                  if (amount > 0) setExchangeRate(Math.round(val / amount * 10000) / 10000);
                }} />
            </div>
          )}
        </div>

        <div className="row mt">
          <div>
            <label className="label">備註</label>
            <textarea className="input" value={note} onChange={(e) => setNote(e.target.value)} />
          </div>
        </div>

        {payersOnly.length > 1 && (
          <div className="mt">
            <label className="label">分帳對象</label>
            <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap", marginTop: "0.3rem" }}>
              {payersOnly.map((adult, idx) => (
                <label key={adult.id || `split-adult-${idx}`} style={{ display: "flex", alignItems: "center", gap: "0.35rem", cursor: "pointer", fontSize: "0.9rem" }}>
                  <input type="checkbox" checked={splitAmong.includes(adult.name)}
                    onChange={(e) => {
                      setSplitAmong(e.target.checked
                        ? [...splitAmong, adult.name]
                        : splitAmong.filter((n) => n !== adult.name)
                      );
                    }} />
                  {adult.name}
                </label>
              ))}
            </div>
            {splitAmong.length > 0 && (
              <div style={{ marginTop: "0.5rem", display: "flex", flexDirection: "column", gap: "0.35rem" }}>
                {splitAmong.map((name, idx) => {
                  const shareAmount = splitShares[name] ?? 0;
                  const shareAmountInConsumption = shareAmount === amountSettlement ? amount :
                    currency !== settlementCurrencyCode && exchangeRate > 0 ? Math.round((shareAmount / exchangeRate) * 100) / 100
                    : shareAmount;
                  return (
                    <div key={name || `share-${idx}`} style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
                      <span style={{ minWidth: "6rem", fontSize: "0.88rem" }}>{name}</span>
                      <input className="input" type="number" min={0} step="1" style={{ width: "8rem" }} value={shareAmount ?? ""}
                        onChange={(e) => { setSplitShares({ ...splitShares, [name]: Math.round(Number(e.target.value) * 100) / 100 }); }} />
                      <span style={{ fontSize: "0.8rem", color: "var(--ink-muted)" }}>
                        {settlementCurrencyCode}
                        {currency !== settlementCurrencyCode && exchangeRate > 0 && (
                          <> / {formatCurrency(shareAmountInConsumption, currency)}</>
                        )}
                      </span>
                    </div>
                  );
                })}
                {splitAmong.length > 1 && (() => {
                  const total = Object.values(splitShares).reduce((s, v) => s + v, 0);
                  const diff = Math.round((amountSettlement - total) * 100) / 100;
                  const diffInConsumption = currency !== settlementCurrencyCode && exchangeRate > 0
                    ? Math.round((diff / exchangeRate) * 100) / 100
                    : diff;
                  return diff !== 0 ? (
                    <p style={{ margin: "0.2rem 0 0", fontSize: "0.82rem", color: diff > 0 ? "var(--warn, #c97c00)" : "var(--danger)" }}>
                      {diff > 0 ? `尚未分配：${diff}` : `超分：${Math.abs(diff)}`} {settlementCurrencyCode}
                      {currency !== settlementCurrencyCode && exchangeRate > 0 && (
                        <>　/ {formatCurrency(Math.abs(diffInConsumption), currency)}</>
                      )}
                    </p>
                  ) : null;
                })()}
              </div>
            )}
          </div>
        )}

        {saveError && <p style={{ color: "var(--danger)", fontSize: "0.85rem", margin: "0.5rem 0 0" }}>{saveError}</p>}

        <div style={{ display: "flex", gap: "0.6rem", marginTop: "1.25rem" }}>
          <button className="cta-btn" type="button" onClick={handleAddExpense} disabled={isSaving} style={{ flex: 1 }}>
            {isSaving ? "新增中…" : "新增花費"}
          </button>
          <Link href={`/travel/${travelId}/expenses`} className="ghost-btn" style={{ flex: 1, textAlign: "center", textDecoration: "none" }}>
            取消
          </Link>
        </div>
      </div>
    </>
  );
}

export default function NewExpensePageWrapper({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const { travels } = useApp();
  const travel = travels.find((t) => t.id === id);
  if (!travel) return null;
  return (
    <NewExpensePage
      travelId={id}
      adults={[
        ...travel.adults,
        ...travel.children
          .filter((c) => c.isPayer !== false)
          .map(({ id: cid, name, isPayer }) => ({ id: cid, name, travellerId: "", isPayer })),
      ]}
      consumptionCurrencyCode={travel.consumptionCurrencyCode ?? ""}
      settlementCurrencyCode={travel.settlementCurrencyCode ?? ""}
    />
  );
}
