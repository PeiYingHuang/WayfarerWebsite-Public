import type {
  CreateExpenseRequest,
  Expense,
  ExpenseSummary,
  SettlementTransaction,
  MemberExpenseRecord,
  UpdateExpenseRequest,
} from "@/types/domain";
import { fetchFileBlob, readEnvelope } from "@/lib/api/core";

export async function createExpense(payload: CreateExpenseRequest, receiptFiles?: File[]) {
  const fd = new FormData();

  fd.append("TravelId", payload.travelId);
  fd.append("PayerMemberId", payload.payerMemberId);
  fd.append("ItemName", payload.itemName);
  fd.append("ConsumptionAmount", payload.consumptionAmount.toString());
  fd.append("CurrencyCode", payload.currencyCode);
  fd.append("ExchangeRate", payload.exchangeRate.toString());
  fd.append("SettlementAmount", payload.settlementAmount.toString());

  if (payload.itineraryDetailId) fd.append("ItineraryDetailId", payload.itineraryDetailId);
  if (payload.category) fd.append("Category", payload.category);
  if (payload.note) fd.append("Note", payload.note);
  if (payload.expenseTime) fd.append("ExpenseTime", payload.expenseTime);

  if (payload.details && payload.details.length > 0) {
    payload.details.forEach((detail, index) => {
      fd.append(`Details[${index}].Item`, detail.item);
      fd.append(`Details[${index}].UnitPrice`, detail.unitPrice.toString());
      fd.append(`Details[${index}].Quantity`, detail.quantity.toString());
      fd.append(`Details[${index}].Amount`, detail.amount.toString());
      fd.append(`Details[${index}].Description`, detail.description ?? "");
      if (detail.detailSplits && detail.detailSplits.length > 0) {
        detail.detailSplits.forEach((split, splitIndex) => {
          fd.append(`Details[${index}].DetailSplits[${splitIndex}].MemberId`, split.memberId);
          fd.append(`Details[${index}].DetailSplits[${splitIndex}].SplitAmount`, split.splitAmount.toString());
        });
      }
    });
  }

  if (payload.splits && payload.splits.length > 0) {
    payload.splits.forEach((split, index) => {
      fd.append(`Splits[${index}].MemberId`, split.memberId);
      fd.append(`Splits[${index}].SplitAmount`, split.splitAmount.toString());
    });
  }

  if (receiptFiles && receiptFiles.length > 0) {
    receiptFiles.forEach((file) => fd.append("receiptFiles", file));
  }

  const response = await fetch("/api/expense", {
    method: "POST",
    body: fd,
  });
  return readEnvelope<{ id: string }>(response);
}

export async function getByTravelId(travelId: string) {
  const qs = new URLSearchParams({ travelId });
  const response = await fetch(`/api/expense?${qs.toString()}`, {
    method: "GET",
  });
  return readEnvelope<ExpenseSummary[]>(response);
}

export async function getExpenseById(id: string) {
  const response = await fetch(`/api/expense/${encodeURIComponent(id)}`, {
    method: "GET",
  });
  return readEnvelope<Expense>(response);
}

export async function updateExpense(id: string, payload: UpdateExpenseRequest) {
  const response = await fetch(`/api/expense/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return readEnvelope<boolean>(response);
}

export async function deleteExpense(id: string) {
  const response = await fetch(`/api/expense/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  return readEnvelope<boolean>(response);
}

export async function getCalculateSettlements(travelId: string) {
  const qs = new URLSearchParams({ travelId });
  const response = await fetch(`/api/expense/calculate-settlements?${qs.toString()}`, {
    method: "GET",
  });
  return readEnvelope<SettlementTransaction[]>(response);
}

export async function getMemberExpense(travelId: string) {
  const qs = new URLSearchParams({ travelId });
  const response = await fetch(`/api/expense/member-expense?${qs.toString()}`, {
    method: "GET",
  });
  return readEnvelope<MemberExpenseRecord[]>(response);
}

export async function exportMemberExpense(memberId: string) {
  const qs = new URLSearchParams({ memberId });
  return fetchFileBlob(
    `/api/expense/export?${qs.toString()}`,
    `expense-export-${memberId}.xlsx`,
  );
}