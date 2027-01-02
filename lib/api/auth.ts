import type { AuthSessionResponse } from "@/types/domain";
import { readEnvelope } from "@/lib/api/core";

export async function registerWithEmail(payload: {
  email: string;
  password: string;
  name: string;
}) {
  const response = await fetch("/api/auth/register", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  return readEnvelope<AuthSessionResponse>(response);
}

export async function loginWithEmail(payload: { email: string; password: string }) {
  const response = await fetch("/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  return readEnvelope<AuthSessionResponse>(response);
}

export async function refreshToken() {
  const response = await fetch("/api/auth/refresh", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });

  return readEnvelope<AuthSessionResponse>(response);
}

export async function logout() {
  const response = await fetch("/api/auth/logout", { method: "POST" });
  return readEnvelope<null>(response);
}
