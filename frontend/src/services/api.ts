import { useAuthStore } from "../stores/authStore";
import { useConnectionStore } from "../stores/connectionStore";

const API_URL = (
  import.meta.env.VITE_API_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);

    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = useAuthStore.getState().token;

  const connection = useConnectionStore.getState();

  const headers = new Headers(options.headers);

  headers.set("Content-Type", "application/json");

  if (token && path !== "/auth/login") {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
    });
  } catch (error) {
    if (options.signal?.aborted) {
      throw error;
    }

    if (token === useAuthStore.getState().token) {
      connection.setServerDown(true);
    }

    throw new ApiError(0, "Network error");
  }

  if (token !== useAuthStore.getState().token) {
    throw new ApiError(401, "Session changed");
  }

  connection.setServerDown(false);

  if (!response.ok) {
    let message = `Error ${response.status}`;

    try {
      const data = await response.json();

      if (typeof data.message === "string") {
        message = data.message;
      } else if (Array.isArray(data.message)) {
        const messages = data.message.filter(
          (item: unknown) => typeof item === "string",
        );

        if (messages.length > 0) {
          message = messages.join(". ");
        }
      }
    } catch {
      message = `Error ${response.status}`;
    }

    if (
      response.status === 401 &&
      token &&
      path !== "/auth/login" &&
      useAuthStore.getState().token === token
    ) {
      useAuthStore.getState().logout();
    }

    throw new ApiError(response.status, message);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  const data = (await response.json()) as T;

  if (token !== useAuthStore.getState().token) {
    throw new ApiError(401, "Session changed");
  }

  return data;
}

export const apiGet = <T>(path: string) =>
  request<T>(path, {
    method: "GET",
  });

export const apiPost = <T>(path: string, body: unknown) =>
  request<T>(path, {
    method: "POST",
    body: JSON.stringify(body),
  });

export const apiPatch = <T>(path: string, body?: unknown) =>
  request<T>(path, {
    method: "PATCH",

    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

export const apiDelete = <T>(path: string) =>
  request<T>(path, {
    method: "DELETE",
  });
