const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "";

if (!BASE_URL) {
  throw new Error("NEXT_PUBLIC_API_URL is not set");
}

function isLocalNetworkHost(hostname: string): boolean {
  const normalizedHostname = hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    normalizedHostname === "localhost" ||
    normalizedHostname === "127.0.0.1" ||
    normalizedHostname === "::1" ||
    normalizedHostname.endsWith(".local")
  ) {
    return true;
  }

  const octets = normalizedHostname.split(".").map(Number);
  if (
    octets.length !== 4 ||
    octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)
  ) {
    return false;
  }

  return (
    octets[0] === 10 ||
    (octets[0] === 192 && octets[1] === 168) ||
    (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31)
  );
}

function getApiBaseUrl(): string {
  const apiUrl = new URL(BASE_URL);

  if (
    typeof window !== "undefined" &&
    isLocalNetworkHost(apiUrl.hostname) &&
    isLocalNetworkHost(window.location.hostname)
  ) {
    apiUrl.hostname = window.location.hostname;
  }

  return apiUrl.toString().replace(/\/$/, "");
}

let accessToken: string | null = null;
let refreshRequest: Promise<string | null> | null = null;

export function setAccessToken(token: string | null): void {
  if (typeof window !== "undefined") {
    accessToken = token;
  }
}

function isAuthEndpoint(path: string): boolean {
  return /^\/auth\/(login|refresh|logout)(?:\/|$)/.test(path);
}

async function parseResponse<T>(response: Response): Promise<T> {
  const text = await response.text();

  if (!text && response.status === 204) {
    return undefined as T;
  }

  let json: unknown;

  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      `Server error ${response.status}: ${text.slice(0, 150)}`,
    );
  }

  if (!response.ok) {
    throw new Error(
      extractApiErrorMessage(json) ??
        `Request failed with status ${response.status}`,
    );
  }

  return json as T;
}

export function extractApiErrorMessage(value: unknown): string | undefined {
  if (typeof value === "string") {
    return value.trim() || undefined;
  }

  if (Array.isArray(value)) {
    const messages = value
      .map(extractApiErrorMessage)
      .filter((message): message is string => Boolean(message));

    return messages.length > 0 ? messages.join(", ") : undefined;
  }

  if (typeof value === "object" && value !== null) {
    const error = value as Record<string, unknown>;
    return (
      extractApiErrorMessage(error.message) ??
      extractApiErrorMessage(error.error)
    );
  }

  return undefined;
}

async function renewAccessToken(): Promise<string | null> {
  if (refreshRequest) return refreshRequest;

  const pendingRequest = (async () => {
    const response = await fetch(`${getApiBaseUrl()}/auth/refresh`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{}",
      credentials: "include",
    });

    if (response.status === 401 || response.status === 403) {
      accessToken = null;
      return null;
    }

    const result = await parseResponse<{ accessToken: string }>(response);
    accessToken = result.accessToken;
    return accessToken;
  })();

  refreshRequest = pendingRequest;

  try {
    return await pendingRequest;
  } finally {
    if (refreshRequest === pendingRequest) {
      refreshRequest = null;
    }
  }
}

export async function apiFetch(
  path: string,
  options: RequestInit = {},
): Promise<Response> {
  const makeRequest = (token: string | null) => {
    const headers = new Headers(options.headers);
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }

    return fetch(`${getApiBaseUrl()}${path}`, {
      ...options,
      headers,
      credentials: "include",
    });
  };

  const tokenAtRequest = accessToken;
  const response = await makeRequest(tokenAtRequest);

  if (response.status !== 401 || isAuthEndpoint(path)) {
    return response;
  }

  if (accessToken && accessToken !== tokenAtRequest) {
    return makeRequest(accessToken);
  }

  const renewedToken = await renewAccessToken();
  if (!renewedToken) {
    return response;
  }

  return makeRequest(renewedToken);
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  return parseResponse<T>(await apiFetch(path, options));
}

export const apiClient = {
  get<T>(path: string): Promise<T> {
    return request<T>(path, { method: "GET" });
  },

  post<T>(path: string, body: unknown): Promise<T> {
    return request<T>(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },

  postFile<T>(path: string, file: File): Promise<T> {
    const formData = new FormData();
    formData.append("file", file);

    return request<T>(path, {
      method: "POST",
      body: formData,
    });
  },

  patch<T>(path: string, body: unknown): Promise<T> {
    return request<T>(path, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },

  put<T>(path: string, body: unknown): Promise<T> {
    return request<T>(path, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  },

  delete<T>(path: string, body?: unknown): Promise<T> {
    return request<T>(path, {
      method: "DELETE",
      ...(body === undefined
        ? {}
        : {
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
          }),
    });
  },
};
