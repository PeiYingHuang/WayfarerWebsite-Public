import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization") || "";
  const { searchParams } = req.nextUrl;
  const qs = new URLSearchParams({
    email: searchParams.get("email") ?? "",
  });
  return backendFetch(`/api/Traveller?${qs}`, {
    method: "GET",
    headers: { Authorization: auth },
  });
}