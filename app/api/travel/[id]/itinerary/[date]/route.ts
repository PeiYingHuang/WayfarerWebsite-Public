import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string; date: string }> },
) {
  const { id, date } = await params;
  const auth = req.headers.get("authorization") || "";
  const body = await req.json();
  return backendFetch(`/api/travel/${id}/itinerary/${date}`, {
    method: "PUT",
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
