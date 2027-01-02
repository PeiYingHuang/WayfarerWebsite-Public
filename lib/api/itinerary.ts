import type {
  ItineraryDayDto,
  UpsertItineraryBatchRequest
} from "@/types/domain";
import { readEnvelope } from "@/lib/api/core";

export async function getItinerary(travelId: string) {
  const response = await fetch(`/api/travel/${encodeURIComponent(travelId)}/itinerary`, {
    method: "GET",
  });
  return readEnvelope<ItineraryDayDto[]>(response);
}

export async function upsertItinerary(
  travelId: string,
  payload: UpsertItineraryBatchRequest,
) {
  const response = await fetch(`/api/travel/${encodeURIComponent(travelId)}/itinerary`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return readEnvelope<ItineraryDayDto[]>(response);
}

export async function generateAiItinerary(
  travelId: string,
  userPreferences: string,
) {
  const qs = new URLSearchParams({ userPreferences });
  const response = await fetch(
    `/api/travel/${encodeURIComponent(travelId)}/itinerary/ai-itinerary?${qs.toString()}`,
    {
      method: "GET",
    },
  );
  return readEnvelope<ItineraryDayDto[]>(response);
}
