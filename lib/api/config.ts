import type { ConfigCurrency, ConfigIata, ExchangeRateDto } from "@/types/domain";
import { readEnvelope } from "@/lib/api/core";

export async function fetchIataInfo(iataCode: string) {
  const response = await fetch(`/api/iata/${encodeURIComponent(iataCode)}`, {
    method: "GET",
  });

  return readEnvelope<ConfigIata>(response);
}

export async function fetchCurrencies() {
  const response = await fetch("/api/config/currency", {
    method: "GET",
  });
  return readEnvelope<ConfigCurrency[]>(response);
}

export async function fetchExchangeRate(
  consumptionCurrencyCode: string,
  settlementCurrencyCode: string,
) {
  const qs = new URLSearchParams({ consumptionCurrencyCode, settlementCurrencyCode });
  const response = await fetch(`/api/exchange-rate?${qs}`, {
    method: "GET",
  });
  return readEnvelope<ExchangeRateDto>(response);
}
