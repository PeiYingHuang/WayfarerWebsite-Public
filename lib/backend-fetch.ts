import { NextResponse } from "next/server";
import { getAccessTokenCookie } from "@/lib/auth-cookies";

const BASE_URL = process.env.BACKEND_API_BASE_URL || "http://localhost:5052";

export async function backendFetch(
  path: string,
  init?: RequestInit,
): Promise<NextResponse> {
  let upstream: Response;

  try {
    const headers = new Headers(init?.headers);
    headers.delete("authorization");
    if (!path.toLowerCase().startsWith("/api/auth/")) {
      const accessToken = await getAccessTokenCookie();
      if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
    }

    upstream = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers,
      cache: "no-store",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Backend unreachable";
    return NextResponse.json({ isSuccess: false, message }, { status: 502 });
  }

  const contentType = upstream.headers.get("content-type") || "";

  // 非 JSON 的回應(例如檔案下載:Excel、PDF、圖片等)直接 pass-through,不做 JSON 解析
  const isJson = contentType.includes("application/json");

  if (!isJson) {
    const headers = new Headers();
    // 保留關鍵 header,讓瀏覽器知道這是檔案下載
    const passthroughHeaders = ["content-type", "content-disposition", "content-length"];
    for (const key of passthroughHeaders) {
      const value = upstream.headers.get(key);
      if (value) headers.set(key, value);
    }

    return new NextResponse(upstream.body, {
      status: upstream.status,
      headers,
    });
  }

  // JSON 回應維持原本邏輯
  const text = await upstream.text();
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return NextResponse.json(
      { isSuccess: false, message: `Backend returned non-JSON (${upstream.status}): ${text.slice(0, 200)}` },
      { status: upstream.status },
    );
  }

  return NextResponse.json(data, { status: upstream.status });
}