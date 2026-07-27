import type { ApiEnvelope } from "@/types/domain";

export async function readEnvelope<T>(response: Response): Promise<ApiEnvelope<T>> {
  const body = (await response.json()) as ApiEnvelope<T>;
  if (!response.ok || !body.isSuccess) {
    throw new Error(body.message || "API request failed.");
  }
  return body;
}

export function withBearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

export function parseFilenameFromDisposition(disposition: string | null): string | null {
  if (!disposition) return null;

  // 優先匹配 filename*=UTF-8''xxx (RFC 5987,正確處理中文/URL-encoded 檔名)
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match) {
    return decodeURIComponent(utf8Match[1].trim());
  }

  // fallback: 一般 filename="xxx"
  const plainMatch = disposition.match(/filename="?([^";]+)"?/i);
  if (plainMatch) {
    return plainMatch[1].trim();
  }

  return null;
}

export async function fetchFileBlob(
  url: string,
  token: string,
  fallbackFilename: string,
): Promise<{ blob: Blob; filename: string }> {
  const response = await fetch(url, {
    method: "GET",
    headers: withBearer(token),
  });

  if (!response.ok) {
    let message = "匯出失敗";
    try {
      const errBody = await response.json();
      message = errBody?.message ?? message;
    } catch {
      // 非 JSON 回應,忽略
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const disposition = response.headers.get("Content-Disposition");
  const filename = parseFilenameFromDisposition(disposition) ?? fallbackFilename;

  return { blob, filename };
}