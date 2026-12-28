const RAW_API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:8080/api/v1"
).replace(/\/+$/, "");
const API_BASE = RAW_API_BASE.endsWith("/api/v1")
  ? RAW_API_BASE
  : `${RAW_API_BASE}/api/v1`;

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("kd_access_token");
}

export function getStoredRefreshToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem("kd_refresh_token");
}

export function storeTokens(accessToken: string, refreshToken: string) {
  localStorage.setItem("kd_access_token", accessToken);
  localStorage.setItem("kd_refresh_token", refreshToken);
}

export function clearTokens() {
  localStorage.removeItem("kd_access_token");
  localStorage.removeItem("kd_refresh_token");
  localStorage.removeItem("kd_user");
}

async function tryRefresh(): Promise<string | null> {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) return null;
  try {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      clearTokens();
      return null;
    }
    const data = await res.json();
    storeTokens(data.accessToken, data.refreshToken);
    if (data.user) {
      localStorage.setItem("kd_user", JSON.stringify(data.user));
    }
    return data.accessToken;
  } catch {
    return null;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  retry = true
): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  if (res.status === 401 && retry && getStoredRefreshToken()) {
    const nextToken = await tryRefresh();
    if (nextToken) {
      return apiFetch<T>(path, options, false);
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = null;
    }
  }

  if (!res.ok) {
    const serverMsg =
      typeof json?.message === "string" && json.message.trim()
        ? json.message
        : text.trim() || res.statusText || "Request failed";
    const statusLabel = res.statusText ? `${res.status} ${res.statusText}` : `${res.status}`;
    console.error(`[API ${statusLabel}] ${options.method ?? "GET"} ${API_BASE}${path}`, text);
    throw new ApiError(res.status, `${statusLabel}: ${serverMsg}`);
  }

  return json as T;
}
