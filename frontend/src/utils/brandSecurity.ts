
export const MAX_BRAND_LOGO_URL_LENGTH = 2048;

const DEFAULT_BRAND_NAME = "Kodelia Gastro";

// ========================================
// DETECCIÓN DE CARACTERES DE CONTROL
// ========================================

function isControlCharacter(character: string): boolean {
  const code = character.charCodeAt(0);

  return code <= 31 || code === 127;
}

function containsControlCharacters(value: string): boolean {
  return Array.from(value).some(isControlCharacter);
}

function replaceControlCharacters(value: string): string {
  return Array.from(value)
    .map((character) =>
      isControlCharacter(character) ? " " : character,
    )
    .join("");
}

// ========================================
// VALIDACIÓN DE URLS EXTERNAS
// ========================================

export function safeBrandLogoUrl(value: unknown): string | null {
  if (typeof value !== "string") {
    return null;
  }

  const input = value.trim();

  if (
    !input ||
    input.length > MAX_BRAND_LOGO_URL_LENGTH
  ) {
    return null;
  }

  // Rechazar caracteres de control.

  if (containsControlCharacters(input)) {
    return null;
  }

  // Rechazar barras invertidas.

  if (input.includes("\\")) {
    return null;
  }

  // Exigir una URL HTTPS absoluta.

  if (!/^https:\/\//i.test(input)) {
    return null;
  }

  try {
    const url = new URL(input);

    if (url.protocol !== "https:") {
      return null;
    }

    // No permitir credenciales dentro de la URL.

    if (url.username || url.password) {
      return null;
    }

    // Verificar que exista un hostname válido.

    if (!url.hostname) {
      return null;
    }

    // Verificar longitud después de normalizar la URL.

    if (
      url.href.length > MAX_BRAND_LOGO_URL_LENGTH
    ) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

// ========================================
// VALIDACIÓN DEL NOMBRE COMERCIAL
// ========================================

export function safeBrandName(
  value: unknown,
  fallback = DEFAULT_BRAND_NAME,
): string {
  if (typeof value !== "string") {
    return fallback;
  }

  const name = replaceControlCharacters(value)
    .replace(/\s+/gu, " ")
    .trim();

  return name || fallback;
}
