import { schoolAuthFetch } from "../src/utils/schoolAuth";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "/api";

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
};

// Returns null when the body is empty or not JSON (e.g. an HTML error page)
function parseJson(text: string) {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

async function request<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = "GET", body } = options;

  // Attaches the access token and silently refreshes it when it expires.
  const response = await schoolAuthFetch(
    `${API_BASE_URL}${endpoint}`,
    {
      method,
      headers: {
        "Content-Type": "application/json",
      },
      ...(body !== undefined
        ? { body: JSON.stringify(body) }
        : {}),
    }
  );

//   const data = await response.json().catch(() => null);
const responseText = await response.text();

const data = parseJson(responseText);

  if (!response.ok) {
    // For "Validation failed" show the first real reason (e.g. "Phone number must be 10 digits")
    const firstIssue = Array.isArray(data?.errors) ? data.errors[0]?.message : undefined;

    throw new Error(
      firstIssue ||
      data?.message ||
      data?.error ||
      `API Error: ${response.status}`
    );
  }

  return data as T;
}

const apiClient = {
  get: <T>(endpoint: string) =>
    request<T>(endpoint),

  post: <T>(endpoint: string, body: unknown) =>
    request<T>(endpoint, {
      method: "POST",
      body,
    }),

  put: <T>(endpoint: string, body: unknown) =>
    request<T>(endpoint, {
      method: "PUT",
      body,
    }),

  patch: <T>(endpoint: string, body: unknown) =>
    request<T>(endpoint, {
      method: "PATCH",
      body,
    }),

  delete: <T>(endpoint: string) =>
    request<T>(endpoint, {
      method: "DELETE",
    }),
};

export default apiClient;
