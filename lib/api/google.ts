import type { GoogleCalendarEvent, SyncToGoogleCalendarRequest } from "@/types/domain";
import { readEnvelope, withBearer } from "@/lib/api/core";

export async function fetchGoogleCalendarEvents(payload: {
  token: string;
  googleAccessToken: string;
  timeMin: string;
  timeMax: string;
}) {
  const qs = new URLSearchParams({
    timeMin: payload.timeMin,
    timeMax: payload.timeMax,
  });

  const response = await fetch(`/api/google/events?${qs.toString()}`, {
    method: "GET",
    headers: {
      ...withBearer(payload.token),
      GcalToken: payload.googleAccessToken,
    },
  });

  return readEnvelope<GoogleCalendarEvent[]>(response);
}

export async function pushGoogleCalendarEvent(payload: {
  token: string;
  body: SyncToGoogleCalendarRequest;
}) {
  const response = await fetch("/api/google/events", {
    method: "POST",
    headers: {
      ...withBearer(payload.token),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload.body),
  });

  return readEnvelope<GoogleCalendarEvent>(response);
}

export async function updateGoogleCalendarEvent(payload: {
  token: string;
  googleAccessToken: string;
  googleEventId: string;
  body: SyncToGoogleCalendarRequest;
}) {
  const response = await fetch(`/api/google/events/${payload.googleEventId}`, {
    method: "PUT",
    headers: {
      ...withBearer(payload.token),
      GcalToken: payload.googleAccessToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload.body),
  });

  return readEnvelope<GoogleCalendarEvent>(response);
}

export async function deleteGoogleCalendarEvent(payload: {
  token: string;
  googleAccessToken: string;
  googleEventId: string;
}) {
  const response = await fetch(`/api/google/events/${payload.googleEventId}`, {
    method: "DELETE",
    headers: {
      ...withBearer(payload.token),
      GcalToken: payload.googleAccessToken,
    },
  });

  return readEnvelope<boolean>(response);
}
