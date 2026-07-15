import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization") || "";
  const googleToken = req.headers.get("gcaltoken") || "";

  const timeMin = req.nextUrl.searchParams.get("timeMin") || "";
  const timeMax = req.nextUrl.searchParams.get("timeMax") || "";

  const qs = new URLSearchParams({ timeMin, timeMax });

  return backendFetch(`/api/GoogleCalendar/events?${qs.toString()}`, {
    method: "GET",
    headers: {
      Authorization: auth,
      "GcalToken": googleToken,
    },
  });
}

export async function POST(req: NextRequest) {
  const auth = req.headers.get("authorization") || "";
  const body = await req.json();
  return backendFetch("/api/GoogleCalendar/events", {
    method: "POST",
    headers: {
      Authorization: auth,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}
