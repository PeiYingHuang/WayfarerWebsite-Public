import type { ConfigCurrency, ConfigIata, ExchangeRateDto } from "@/types/domain";
import { readEnvelope, withBearer } from "@/lib/api/core";

export async function fetchIataInfo(token: string, iataCode: string) {
  const response = await fetch(`/api/iata/${encodeURIComponent(iataCode)}`, {
    method: "GET",
    headers: withBearer(token),
  });

  return readEnvelope<ConfigIata>(response);
}

export async function fetchCurrencies(token: string) {
  const response = await fetch("/api/config/currency", {
    method: "GET",
    headers: withBearer(token),
  });
  return readEnvelope<ConfigCurrency[]>(response);
}

export async function fetchExchangeRate(
  token: string,
  consumptionCurrencyCode: string,
  settlementCurrencyCode: string,
) {
  const qs = new URLSearchParams({ consumptionCurrencyCode, settlementCurrencyCode });
  const response = await fetch(`/api/exchange-rate?${qs}`, {
    method: "GET",
    headers: withBearer(token),
  });
  return readEnvelope<ExchangeRateDto>(response);
}
