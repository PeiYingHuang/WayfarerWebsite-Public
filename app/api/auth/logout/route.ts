import { NextResponse } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";
import { clearAuthCookies, getRefreshTokenCookie } from "@/lib/auth-cookies";

export async function POST() {
  const refreshToken = await getRefreshTokenCookie();
  if (refreshToken) {
    await backendFetch("/api/Auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
  }

  const response = NextResponse.json({ isSuccess: true, message: "", data: null });
  clearAuthCookies(response);
  return response;
}
