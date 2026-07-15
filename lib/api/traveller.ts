import type {
  Traveller
} from "@/types/domain";
import { readEnvelope, withBearer } from "@/lib/api/core";

export async function getTravellerByEmail(token: string, email: string) {
    const qs = new URLSearchParams({ email });
  const response = await fetch(`/api/traveller?${qs}`, {
    method: "GET",
    headers: withBearer(token),
  });

  return readEnvelope<Traveller>(response);
}