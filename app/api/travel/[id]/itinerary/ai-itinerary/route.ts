import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = req.headers.get("authorization") || "";
  const userPreferences = req.nextUrl.searchParams.get("userPreferences") ?? "";
  return backendFetch(
    `/api/travel/${id}/itinerary/ai-itinerary?userPreferences=${encodeURIComponent(userPreferences)}`,
    {
      method: "GET",
      headers: { Authorization: auth },
    },
  );
}
