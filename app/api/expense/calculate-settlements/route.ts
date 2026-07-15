import { NextRequest } from "next/server";
import { backendFetch } from "@/lib/backend-fetch";

export async function GET(req: NextRequest) {
  const auth = req.headers.get("authorization") || "";
  const search = req.nextUrl.search || "";
  return backendFetch(`/api/expense/calculate-settlements${search}`, {
    method: "GET",
    headers: { Authorization: auth },
  });
}
