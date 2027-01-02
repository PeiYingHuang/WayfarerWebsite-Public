import type {
  Traveller
} from "@/types/domain";
import { readEnvelope } from "@/lib/api/core";

export async function getTravellerByEmail(email: string) {
    const qs = new URLSearchParams({ email });
  const response = await fetch(`/api/traveller?${qs}`, {
    method: "GET",
  });

  return readEnvelope<Traveller>(response);
}