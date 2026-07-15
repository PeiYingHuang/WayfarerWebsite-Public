import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization") || "";
  const { searchParams } = req.nextUrl;
  const qs = new URLSearchParams({
    consumptionCurrencyCode: searchParams.get("consumptionCurrencyCode") ?? "",
    settlementCurrencyCode: searchParams.get("settlementCurrencyCode") ?? "",
  });
  return backendFetch(`/api/ExchangeRate?${qs}`, {
    method: "GET",
    headers: { Authorization: auth },
  });
}
