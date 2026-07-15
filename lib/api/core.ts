import type { ApiEnvelope } from "@/types/domain";

export async function readEnvelope<T>(response: Response): Promise<ApiEnvelope<T>> {
  const body = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok || !body.isSuccess) {
    throw new Error(body.message || "API request failed.");
  }
  return body;
}

export function withBearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}
