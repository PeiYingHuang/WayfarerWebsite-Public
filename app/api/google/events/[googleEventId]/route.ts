import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ googleEventId: string }> },
) {
  const { googleEventId } = await params;
  const auth = req.headers.get("authorization") || "";
  const googleToken = req.headers.get("gcaltoken") || "";
  const body = await req.json();

  return backendFetch(`/api/GoogleCalendar/events/${googleEventId}`, {
    method: "PUT",
    headers: {
      Authorization: auth,
      "GcalToken": googleToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ googleEventId: string }> },
) {
  const { googleEventId } = await params;
  const auth = req.headers.get("authorization") || "";
  const googleToken = req.headers.get("gcaltoken") || "";

  return backendFetch(`/api/GoogleCalendar/events/${googleEventId}`, {
    method: "DELETE",
    headers: {
      Authorization: auth,
      "GcalToken": googleToken,
    },
  });
}
