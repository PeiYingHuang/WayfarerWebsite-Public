import "server-only";

import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import type { ApiEnvelope, AuthResponse, AuthSessionResponse } from "@/types/domain";

const ACCESS_TOKEN_COOKIE = "wayfarer_access_token";
const REFRESH_TOKEN_COOKIE = "wayfarer_refresh_token";

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export async function getAccessTokenCookie() {
  return (await cookies()).get(ACCESS_TOKEN_COOKIE)?.value;
}

export async function getRefreshTokenCookie() {
  return (await cookies()).get(REFRESH_TOKEN_COOKIE)?.value;
}

export async function completeAuthResponse(
  upstream: Response,
  clearOnUnauthorized = false,
) {
  let envelope: ApiEnvelope<AuthResponse>;
  try {
    envelope = JSON.parse(await upstream.text()) as ApiEnvelope<AuthResponse>;
  } catch {
    const response = NextResponse.json(
      {
        isSuccess: false,
        message: "Authentication service returned an invalid response.",
        data: null,
      },
      { status: 502 },
    );
    if (clearOnUnauthorized) {
      clearAuthCookies(response);
    }
    return response;
  }

  if (!upstream.ok || !envelope.isSuccess) {
    const response = NextResponse.json(
      {
        ...envelope,
        message:
          clearOnUnauthorized && [401, 403].includes(upstream.status)
            ? "Not logged in."
            : envelope.message,
      },
      { status: upstream.status },
    );
    if (clearOnUnauthorized && [401, 403].includes(upstream.status)) {
      clearAuthCookies(response);
    }
    return response;
  }

  const auth = envelope.data;
  if (
    !auth?.accessToken ||
    !auth.refreshToken ||
    !auth.travellerId ||
    !auth.name ||
    !Number.isFinite(Date.parse(auth.expiresAtUtc)) ||
    !Number.isFinite(Date.parse(auth.refreshTokenExpiresAtUtc))
  ) {
    throw new Error("Authentication response is missing valid session data.");
  }

  const data: AuthSessionResponse = {
    travellerId: auth.travellerId,
    name: auth.name,
    expiresAtUtc: auth.expiresAtUtc,
  };
  const response = NextResponse.json(
    { ...envelope, data } satisfies ApiEnvelope<AuthSessionResponse>,
    { status: upstream.status },
  );
  response.cookies.set(ACCESS_TOKEN_COOKIE, auth.accessToken, {
    ...cookieOptions,
    expires: new Date(auth.expiresAtUtc),
  });
  response.cookies.set(REFRESH_TOKEN_COOKIE, auth.refreshToken, {
    ...cookieOptions,
    expires: new Date(auth.refreshTokenExpiresAtUtc),
  });
  return response;
}

export function clearAuthCookies(response: NextResponse) {
  response.cookies.set(ACCESS_TOKEN_COOKIE, "", { ...cookieOptions, maxAge: 0 });
  response.cookies.set(REFRESH_TOKEN_COOKIE, "", { ...cookieOptions, maxAge: 0 });
}
