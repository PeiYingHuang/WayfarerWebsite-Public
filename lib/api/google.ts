import type { GoogleCalendarEvent, SyncToGoogleCalendarRequest } from "@/types/domain";
import { readEnvelope } from "@/lib/api/core";

export async function fetchGoogleCalendarEvents(payload: {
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
      GcalToken: payload.googleAccessToken,
    },
  });

  return readEnvelope<GoogleCalendarEvent[]>(response);
}

export async function pushGoogleCalendarEvent(payload: {
  body: SyncToGoogleCalendarRequest;
}) {
  const response = await fetch("/api/google/events", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload.body),
  });

  return readEnvelope<GoogleCalendarEvent>(response);
}

export async function updateGoogleCalendarEvent(payload: {
  googleAccessToken: string;
  googleEventId: string;
  body: SyncToGoogleCalendarRequest;
}) {
  const response = await fetch(`/api/google/events/${payload.googleEventId}`, {
    method: "PUT",
    headers: {
      GcalToken: payload.googleAccessToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload.body),
  });

  return readEnvelope<GoogleCalendarEvent>(response);
}

export async function deleteGoogleCalendarEvent(payload: {
  googleAccessToken: string;
  googleEventId: string;
}) {
  const response = await fetch(`/api/google/events/${payload.googleEventId}`, {
    method: "DELETE",
    headers: {
      GcalToken: payload.googleAccessToken,
    },
  });

  return readEnvelope<boolean>(response);
}
