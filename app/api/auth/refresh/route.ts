import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";
import { completeAuthResponse, getRefreshTokenCookie } from "@/lib/auth-cookies";

export async function POST() {
  const refreshToken = await getRefreshTokenCookie();
  if (!refreshToken) {
    const response = NextResponse.json(
      { isSuccess: false, message: "Not logged in.", data: null },
      { status: 401 },
    );
    return completeAuthResponse(response, true);
  }

  const response = await backendFetch("/api/Auth/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });
  return completeAuthResponse(response, true);
}
