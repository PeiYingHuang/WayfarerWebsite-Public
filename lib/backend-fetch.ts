import { NextResponse } from "next/server";

const BASE_URL = process.env.BACKEND_API_BASE_URL || "http://localhost:5052";

export async function backendFetch(
  path: string,
  init?: RequestInit,
): Promise<NextResponse> {
  let upstream: Response;

  try {
    upstream = await fetch(`${BASE_URL}${path}`, {
      ...init,
      cache: "no-store",
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Backend unreachable";
    return NextResponse.json({ isSuccess: false, message }, { status: 502 });
  }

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
