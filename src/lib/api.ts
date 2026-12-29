import { QueryClient } from "@tanstack/react-query";

export const client = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      staleTime: 30000,
      gcTime: 45000,
      refetchOnWindowFocus: false,
    },
  },
});

export async function api<T = unknown>(
  path: string,
  data?: unknown,
  csrf = "",
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch("/api/" + path, {
    method: data ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      "X-LifeLog": "1",
      "X-CSRF": csrf,
    },
    body: JSON.stringify(data),
    cache: "no-store",
    credentials: "same-origin",
    signal: signal
      ? AbortSignal.any([signal, AbortSignal.timeout(20000)])
      : AbortSignal.timeout(20000),
  }).catch(() => {
    throw Error("Connection lost. Please try again.");
  });

  if (response.status === 401 && !path.startsWith("auth/")) lockScreen();

  if (!response.ok) {
    throw Error(
      response.status === 429
        ? "Too many attempts. Retry in " +
            (Number(response.headers.get("Retry-After")) || 60) +
            " seconds."
        : response.status >= 500
          ? "Service unavailable. Try again shortly."
          : path.startsWith("auth/sign-in")
            ? "Email or password is incorrect."
            : path.startsWith("auth/sign-up")
              ? "Check your setup key and account details."
              : response.status === 403
                ? "Session expired. Refresh and try again."
                : response.status === 404
                  ? "Entry unavailable."
                  : "Could not complete the request. Check your details.",
    );
  }

  return response.json().catch(() => {
    throw Error("Invalid server response. Try again.");
  });
}

export function lockScreen() {
  document.documentElement.hidden = true;
  client.clear();
  location.reload();
}
