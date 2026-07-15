import type {
  ApiEnvelope,
  ItineraryDayDto,
  TravelResponse,
  TravelSummary,
  UpsertItineraryBatchRequest,
  UpsertTravelRequest,
} from "@/types/domain";
import { readEnvelope, withBearer } from "@/lib/api/core";

export async function getItinerary(token: string, travelId: string) {
  const response = await fetch(`/api/travel/${encodeURIComponent(travelId)}/itinerary`, {
    method: "GET",
    headers: withBearer(token),
  });
  return readEnvelope<ItineraryDayDto[]>(response);
}

export async function upsertItinerary(
  token: string,
  travelId: string,
  payload: UpsertItineraryBatchRequest,
) {
  const response = await fetch(`/api/travel/${encodeURIComponent(travelId)}/itinerary`, {
    method: "PUT",
    headers: { ...withBearer(token), "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  return readEnvelope<ItineraryDayDto[]>(response);
}

export async function generateAiItinerary(
  token: string,
  travelId: string,
  userPreferences: string,
) {
  const response = await fetch(
    `/api/travel/${encodeURIComponent(travelId)}/itinerary/ai-itinerary?userPreferences=${encodeURIComponent(userPreferences)}`,
    {
      method: "GET",
      headers: withBearer(token),
    },
  );
  return readEnvelope<ItineraryDayDto[]>(response);
}
