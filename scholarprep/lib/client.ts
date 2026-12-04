export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

export async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = (await response.json().catch(() => ({}))) as { error?: string; code?: string } & Record<string, unknown>;

  if (!response.ok) {
    throw new ApiError(
      data.error || `Permintaan gagal (HTTP ${response.status}).`,
      response.status,
      typeof data.code === "string" ? data.code : undefined,
    );
  }

  return data as T;
}

export async function getJson<T>(url: string): Promise<T> {
  const response = await fetch(url, { cache: "no-store" });
  const data = (await response.json().catch(() => ({}))) as { error?: string; code?: string } & Record<string, unknown>;

  if (!response.ok) {
    throw new ApiError(
      data.error || `Permintaan gagal (HTTP ${response.status}).`,
      response.status,
      typeof data.code === "string" ? data.code : undefined,
    );
  }

  return data as T;
}
