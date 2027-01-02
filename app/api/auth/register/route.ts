import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";
import { completeAuthResponse } from "@/lib/auth-cookies";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const response = await backendFetch("/api/Auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return completeAuthResponse(response);
}
