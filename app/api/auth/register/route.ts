import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function POST(req: NextRequest) {
  const body = await req.json();
  return backendFetch("/api/Auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
