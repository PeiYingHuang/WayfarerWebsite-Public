import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ code: string }> },
) {
  const { code } = await params;
  const auth = req.headers.get("authorization") || "";
  return backendFetch(`/api/ConfigIata/${encodeURIComponent(code)}`, {
    method: "GET",
    headers: { Authorization: auth },
  });
}
