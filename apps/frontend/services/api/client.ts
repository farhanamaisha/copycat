const BASE_URL = process.env.NEXT_PUBLIC_API_URL;

if (!BASE_URL) {
  throw new Error("NEXT_PUBLIC_API_URL is not set");
}

async function parseResponse<T>(response: Response): Promise<T> {
  const text = await response.text();

  let json: unknown;

  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(
      `Server error ${response.status}: ${text.slice(0, 150)}`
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

function getToken(): string | null {
  if (typeof window === "undefined") {
    return null;
  }

  return localStorage.getItem("accessToken");
}

function buildHeaders(
  extra?: Record<string, string>,
  json = true,
): Record<string, string> {
  const headers: Record<string, string> = json
    ? { "Content-Type": "application/json", ...extra }
    : { ...extra };

  const token = getToken();

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  return headers;
}

export const apiClient = {
  async get<T>(path: string): Promise<T> {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: "GET",
      headers: buildHeaders(),
    });

    return parseResponse<T>(response);
  },

  async post<T>(path: string, body: unknown): Promise<T> {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: buildHeaders(),
      body: JSON.stringify(body),
    });

    return parseResponse<T>(response);
  },

  async postFile<T>(path: string, file: File): Promise<T> {
    const formData = new FormData();
    formData.append("file", file);

    const response = await fetch(`${BASE_URL}${path}`, {
      method: "POST",
      headers: buildHeaders(undefined, false),
      body: formData,
    });

    return parseResponse<T>(response);
  },

  async patch<T>(path: string, body: unknown): Promise<T> {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: "PATCH",
      headers: buildHeaders(),
      body: JSON.stringify(body),
    });

    return parseResponse<T>(response);
  },

  async put<T>(path: string, body: unknown): Promise<T> {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: "PUT",
      headers: buildHeaders(),
      body: JSON.stringify(body),
    });

    return parseResponse<T>(response);
  },

  async delete<T>(path: string, body?: unknown): Promise<T> {
    const response = await fetch(`${BASE_URL}${path}`, {
      method: "DELETE",
      headers: buildHeaders(),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });

    return parseResponse<T>(response);
  },
};