import type {
  ApiEnvelope,
  TravelResponse,
  TravelSummary,
  UpsertTravelRequest,
} from "@/types/domain";
import { readEnvelope } from "@/lib/api/core";

const TRAVEL_CACHE_TTL_MS = 15000;
const travelResponseCache = new Map<string, { value: ApiEnvelope<TravelResponse>; expiresAt: number }>();
const travelInFlight = new Map<string, Promise<ApiEnvelope<TravelResponse>>>();

function buildTravelCacheKey(sessionId: string, travelId: string) {
  return `${sessionId}::${travelId}`;
}

export async function getTravels() {
  const response = await fetch("/api/travel", {
    method: "GET",
  });
  return readEnvelope<TravelResponse[]>(response);
}

export async function getTravelsSummary() {
  const response = await fetch("/api/travel/summary", {
    method: "GET",
  });
  return readEnvelope<TravelSummary[]>(response);
}

export async function getTravel(
  sessionId: string,
  travelId: string,
  options?: { force?: boolean },
) {
  const key = buildTravelCacheKey(sessionId, travelId);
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

export async function createTravel(payload: UpsertTravelRequest) {
  const response = await fetch("/api/travel", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return readEnvelope<TravelResponse>(response);
}

export async function updateTravel(sessionId: string, id: string, payload: UpsertTravelRequest) {
  const response = await fetch(`/api/travel/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const envelope = await readEnvelope<TravelResponse>(response);
  const key = buildTravelCacheKey(sessionId, id);
  travelResponseCache.set(key, { value: envelope, expiresAt: Date.now() + TRAVEL_CACHE_TTL_MS });
  return envelope;
}

export async function deleteTravel(id: string) {
  const response = await fetch(`/api/travel/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  return readEnvelope<boolean>(response);
}