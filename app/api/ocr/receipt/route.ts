import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function POST(req: NextRequest) {
  const auth = req.headers.get("authorization") || "";
  const body = await req.formData();
  return backendFetch("/api/ocr/receipt", {
    method: "POST",
    headers: { Authorization: auth },
    body,
  });
}
