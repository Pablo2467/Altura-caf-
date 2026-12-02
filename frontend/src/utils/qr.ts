import { isQrToken } from "../stores/customerSessionStore";

function frontendOrigin(): string {
  const configured = import.meta.env.VITE_PUBLIC_APP_URL;

  const url = new URL(configured || window.location.origin);

  if (
    !["http:", "https:"].includes(url.protocol) ||
    url.username ||
    url.password
  ) {
    throw new Error("Invalid public application URL");
  }

  return url.origin;
}

export function permanentQrUrl(qrToken: string): string {
  if (!isQrToken(qrToken)) {
    throw new Error("Invalid table QR token");
  }

  return new URL(`/table/${qrToken}`, frontendOrigin()).toString();
}

export function sessionQrUrl(qrToken: string, sessionToken: string): string {
  if (!isQrToken(sessionToken)) {
    throw new Error("Invalid table session token");
  }

  const url = new URL(permanentQrUrl(qrToken));

  url.hash = new URLSearchParams({
    session: sessionToken,
  }).toString();

  return url.toString();
}

export function sessionTokenFromHash(hash: string): string | null {
  const params = new URLSearchParams(hash.replace(/^#/, ""));

  const token = params.get("session");

  return isQrToken(token) ? token : null;
}

export function formatQrMoney(amount: number, language: string): string {
  return new Intl.NumberFormat(language.startsWith("en") ? "en-US" : "es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
    minimumFractionDigits: 0,
  }).format(amount);
}

export function formatQrDate(date: string, language: string): string {
  return new Intl.DateTimeFormat(
    language.startsWith("en") ? "en-US" : "es-CO",
    {
      dateStyle: "short",
      timeStyle: "short",
      timeZone: "America/Bogota",
    },
  ).format(new Date(date));
}
