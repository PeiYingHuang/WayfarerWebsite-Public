import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization") || "";
  const search = req.nextUrl.search || "";
  return backendFetch(`/api/expense${search}`, {
    method: "GET",
    headers: { Authorization: auth },
  });
}

export async function POST(req: NextRequest) {
  const auth = req.headers.get("authorization") || "";
  const contentType = req.headers.get("content-type") || "";

  if (contentType.includes("multipart/form-data")) {
    const body = await req.arrayBuffer();
    return backendFetch("/api/expense", {
      method: "POST",
      headers: { Authorization: auth, "Content-Type": contentType },
      body,
    });
  }

  const body = await req.json();
  return backendFetch("/api/expense", {
    method: "POST",
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}
