import { create } from "zustand";

const STORAGE_KEY = "kodelia.customer.table-session.v1";

export interface CustomerSession {
  qrToken: string;
  token: string;
}

interface CustomerSessionState {
  session: CustomerSession | null;
  revision: number;

  connect: (qrToken: string, token: string) => void;

  disconnect: (expectedToken?: string) => void;
}

export function isQrToken(value: unknown): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

function loadSession(): CustomerSession | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);

    if (!raw) return null;

    const data = JSON.parse(raw);

    if (!isQrToken(data.qrToken) || !isQrToken(data.token)) {
      sessionStorage.removeItem(STORAGE_KEY);

      return null;
    }

    return {
      qrToken: data.qrToken,
      token: data.token,
    };
  } catch {
    return null;
  }
}

function saveSession(session: CustomerSession | null): void {
  try {
    if (!session) {
      sessionStorage.removeItem(STORAGE_KEY);

      return;
    }

    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    
    return;
  }
}

export const useCustomerSessionStore = create<CustomerSessionState>(
  (set, get) => ({
    session: loadSession(),
    revision: 0,

    connect: (qrToken, token) => {
      if (!isQrToken(qrToken) || !isQrToken(token)) {
        return;
      }

      const current = get().session;

      if (current?.qrToken === qrToken && current.token === token) {
        return;
      }

      const session = {
        qrToken,
        token,
      };

      saveSession(session);

      set((state) => ({
        session,
        revision: state.revision + 1,
      }));
    },

    disconnect: (expectedToken) => {
      const current = get().session;

      if (expectedToken !== undefined && current?.token !== expectedToken) {
        return;
      }

      saveSession(null);

      set((state) => ({
        session: null,
        revision: state.revision + 1,
      }));
    },
  }),
);
