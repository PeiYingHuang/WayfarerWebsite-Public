import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization") || "";
  return backendFetch("/api/Me/friends", {
    method: "GET",
    headers: { Authorization: auth },
  });
}
