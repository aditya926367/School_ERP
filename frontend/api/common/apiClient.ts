import { schoolAuthFetch } from "../../src/utils/schoolAuth";
import { trackRequest } from "../../src/utils/requestActivity";
import { API_BASE_URL } from "../../src/config/api";

type RequestOptions = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  // Optional: lets a caller cancel a read (for example on timeout or when
  // nothing on screen needs the answer any more). Not used for mutations.
  signal?: AbortSignal;
};

// Error thrown for an HTTP error response. It is still an Error, so
// existing `catch (err) { err.message }` code keeps working; `status`
// lets callers tell a rejected request (4xx) from a server failure (5xx).
export class ApiError extends Error {
  public readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// Returns null when the body is empty or not JSON (e.g. an HTML error page)
function parseJson(text: string) {
  try {
    return text ? JSON.parse(text) : null;
  } catch {
    return null;
  }
}

function request<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  const result = sendRequest<T>(endpoint, options);
  // The header checks unread counts periodically, even when the user is idle.
  return endpoint.split("?")[0].endsWith("/unread-count") ? result : trackRequest(result);
}

async function sendRequest<T>(
  endpoint: string,
  options: RequestOptions = {}
): Promise<T> {
  const { method = "GET", body, signal } = options;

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
      ...(signal ? { signal } : {}),
    }
  );

//   const data = await response.json().catch(() => null);
const responseText = await response.text();

const data = parseJson(responseText);

  if (!response.ok) {
    // For "Validation failed" show the first real reason (e.g. "Phone number must be 10 digits")
    const firstIssue = Array.isArray(data?.errors) ? data.errors[0]?.message : undefined;

    throw new ApiError(
      firstIssue ||
      data?.message ||
      data?.error ||
      `API Error: ${response.status}`,
      response.status
    );
  }

  return data as T;
}

export function fetchSchoolFile(url: string): Promise<Blob | null> {
  return trackRequest(schoolAuthFetch(url).then(response => response.ok ? response.blob() : null));
}

const apiClient = {
  get: <T>(endpoint: string, options: { signal?: AbortSignal } = {}) =>
    request<T>(endpoint, { signal: options.signal }),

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
