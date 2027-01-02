import type { OcrReceiptDto } from "@/types/domain";
import { readEnvelope } from "@/lib/api/core";

export async function parseReceipt(
  images: File | File[],
  currency?: string,
) {
  const fd = new FormData();
  const files = Array.isArray(images) ? images : [images];
  files.forEach((image) => fd.append("image", image));
  if (currency) fd.append("currency", currency);
  const response = await fetch("/api/ocr/receipt", {
    method: "POST",
    body: fd,
  });
  return readEnvelope<OcrReceiptDto>(response);
}
