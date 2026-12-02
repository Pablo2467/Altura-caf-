import type { Category } from "../types";

import type {
  CustomerOrder,
  CustomerRequestResponse,
  CustomerRequestType,
  PublicTable,
} from "../types/qr";

const API_URL = (
  import.meta.env.VITE_API_URL ?? "http://localhost:3000"
).replace(/\/+$/, "");

export class CustomerApiError extends Error {
  readonly status: number;
  readonly retryAfter: number | null;

  constructor(
    status: number,
    message: string,
    retryAfter: number | null = null,
  ) {
    super(message);
    this.name = "CustomerApiError";
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string,
): Promise<T> {
  const headers = new Headers(options.headers);

  headers.set("Accept", "application/json");

  if (options.body) {
    headers.set("Content-Type", "application/json");
  }

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, {
      ...options,
      headers,
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
    });
  } catch (error) {
    if (options.signal?.aborted) {
      throw error;
    }

    throw new CustomerApiError(0, "Network error");
  }

  if (!response.ok) {
    let message = `HTTP ${response.status}`;

    let retryAfter: number | null = null;

    try {
      const data = await response.json();

      if (typeof data.message === "string") {
        message = data.message;
      }

      if (Array.isArray(data.message)) {
        message = data.message.join(". ");
      }

      if (
        typeof data.retryAfter === "number" &&
        Number.isFinite(data.retryAfter)
      ) {
        retryAfter = Math.max(0, data.retryAfter);
      }
    } catch {
      message = `HTTP ${response.status}`;
    }

    throw new CustomerApiError(response.status, message, retryAfter);
  }

  return response.json() as Promise<T>;
}

function tablePath(qrToken: string): string {
  return `/public/table/${encodeURIComponent(qrToken)}`;
}

export const customerApi = {
  getTable(qrToken: string, signal?: AbortSignal) {
    return request<PublicTable>(tablePath(qrToken), { signal });
  },

  getMenu(signal?: AbortSignal) {
    return request<Category[]>("/public/menu", { signal });
  },

  getOrder(qrToken: string, token: string, signal?: AbortSignal) {
    return request<CustomerOrder>(
      `${tablePath(qrToken)}/order`,
      { signal },
      token,
    );
  },

  sendRequest(qrToken: string, token: string, type: CustomerRequestType) {
    return request<CustomerRequestResponse>(
      `${tablePath(qrToken)}/request`,
      {
        method: "POST",
        body: JSON.stringify({ type }),
      },
      token,
    );
  },
};
