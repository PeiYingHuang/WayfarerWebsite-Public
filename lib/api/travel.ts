import type {
  ApiEnvelope,
  TravelResponse,
  TravelSummary,
  UpsertTravelRequest,
} from "@/types/domain";
import { readEnvelope, withBearer } from "@/lib/api/core";

const TRAVEL_CACHE_TTL_MS = 15000;
const travelResponseCache = new Map<string, { value: ApiEnvelope<TravelResponse>; expiresAt: number }>();
const travelInFlight = new Map<string, Promise<ApiEnvelope<TravelResponse>>>();

function buildTravelCacheKey(token: string, travelId: string) {
  return `${token}::${travelId}`;
}

export async function getTravels(token: string) {
  const response = await fetch("/api/travel", {
    method: "GET",
    headers: withBearer(token),
  });
  return readEnvelope<TravelResponse[]>(response);
}

export async function getTravelsSummary(token: string) {
  const response = await fetch("/api/travel/summary", {
    method: "GET",
    headers: withBearer(token),
  });
  return readEnvelope<TravelSummary[]>(response);
}

export async function getTravel(
  token: string,
  travelId: string,
  options?: { force?: boolean },
) {
  const key = buildTravelCacheKey(token, travelId);
  const force = options?.force === true;

  if (!force) {
    const cached = travelResponseCache.get(key);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.value;
    }

    const inFlight = travelInFlight.get(key);
    if (inFlight) {
      return inFlight;
    }
  }

  const request = (async () => {
    const response = await fetch(`/api/travel/${encodeURIComponent(travelId)}`, {
      method: "GET",
      headers: withBearer(token),
    });
    const envelope = await readEnvelope<TravelResponse>(response);
    travelResponseCache.set(key, { value: envelope, expiresAt: Date.now() + TRAVEL_CACHE_TTL_MS });
    return envelope;
  })();

  travelInFlight.set(key, request);
  try {
    return await request;
  } finally {
    const pending = travelInFlight.get(key);
    if (pending === request) {
      travelInFlight.delete(key);
    }
  }
}

export async function createTravel(token: string, payload: UpsertTravelRequest) {
  const response = await fetch("/api/travel", {
    method: "POST",
    headers: { ...withBearer(token), "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return readEnvelope<TravelResponse>(response);
}

export async function updateTravel(token: string, id: string, payload: UpsertTravelRequest) {
  const response = await fetch(`/api/travel/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { ...withBearer(token), "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const envelope = await readEnvelope<TravelResponse>(response);
  const key = buildTravelCacheKey(token, id);
  travelResponseCache.set(key, { value: envelope, expiresAt: Date.now() + TRAVEL_CACHE_TTL_MS });
  return envelope;
}

export async function deleteTravel(token: string, id: string) {
  const response = await fetch(`/api/travel/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: withBearer(token),
  });
  return readEnvelope<boolean>(response);
}