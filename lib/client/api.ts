export class ApiClientError extends Error {
  constructor(
    message: string,
    public status: number,
    public isNetwork = false,
  ) {
    super(message);
  }
}

/** fetch wrapper: JSON in/out, throws ApiClientError with the server's message. */
export async function api<T = unknown>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...rest.headers },
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new ApiClientError("You appear to be offline", 0, true);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiClientError((data as { error?: string }).error || `Request failed (${res.status})`, res.status);
  return data as T;
}

export function qs(params: Record<string, string | number | undefined | null>) {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  const s = sp.toString();
  return s ? `?${s}` : "";
}
