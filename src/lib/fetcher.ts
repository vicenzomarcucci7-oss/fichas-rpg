"use client";
/** Cliente HTTP do navegador com mensagens de erro em português. */
export async function apiFetch<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const headers: Record<string, string> = { ...(init?.headers as Record<string, string>) };
  let body = init?.body;
  if (init?.json !== undefined) {
    headers["content-type"] = "application/json";
    body = JSON.stringify(init.json);
  }
  const res = await fetch(url, { ...init, headers, body });
  const ct = res.headers.get("content-type") ?? "";
  const data = ct.includes("application/json") ? await res.json() : await res.text();
  if (!res.ok) {
    const msg = typeof data === "object" && data && "error" in data ? String((data as { error: string }).error) : `Erro ${res.status}`;
    const err = new Error(msg) as Error & { details?: unknown; status?: number };
    err.details = typeof data === "object" ? (data as { details?: unknown }).details : undefined;
    err.status = res.status;
    throw err;
  }
  return data as T;
}
