import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = req.headers.get("authorization") || "";
  const search = req.nextUrl.search || "";
  return backendFetch(
    `/api/travel/${id}/itinerary/ai-itinerary${search}`,
    {
      method: "GET",
      headers: { Authorization: auth },
    },
  );
}
