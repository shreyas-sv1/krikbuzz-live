export const API_URL =
  import.meta.env.VITE_API_URL || "http://localhost:8080";

export const WS_URL =
  import.meta.env.VITE_WS_URL || "ws://localhost:8080/ws";

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers = new Headers(options.headers);

  if (options.body) {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.message || `Request failed: ${response.status}`
    );
  }

  return data as T;
}

export function matchSocketUrl(
  matchId: string,
  since: number
) {
  const url = new URL(WS_URL);

  url.searchParams.set("matchId", matchId);
  url.searchParams.set("since", String(since));

  return url.toString();
}