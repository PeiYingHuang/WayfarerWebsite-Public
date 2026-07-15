import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function PUT(req: NextRequest) {
  const auth = req.headers.get("authorization") || "";
  const body = await req.json();
  return backendFetch("/api/Me/password", {
    method: "PUT",
    headers: {
      Authorization: auth,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });
}
