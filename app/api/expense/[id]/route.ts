import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = req.headers.get("authorization") || "";
  return backendFetch(`/api/expense/${encodeURIComponent(id)}`, {
    method: "GET",
    headers: { Authorization: auth },
  });
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = req.headers.get("authorization") || "";
  const body = await req.text();
  return backendFetch(`/api/expense/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { Authorization: auth, "Content-Type": "application/json" },
    body,
  });
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const auth = req.headers.get("authorization") || "";
  return backendFetch(`/api/expense/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Authorization: auth },
  });
}
