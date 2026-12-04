import { describe, expect, it } from "vitest";

import {
  MAX_BRAND_LOGO_URL_LENGTH,
  safeBrandLogoUrl,
  safeBrandName,
} from "./brandSecurity";

describe("Kodelia Gastro - Brand Security", () => {
  // ========================================
  // VALIDACIÓN DE LOGOTIPOS
  // ========================================

  describe("safeBrandLogoUrl", () => {
    it.each([
      "https://example.com/logo.png",
      "https://example.com/logo.jpg",
      "https://example.com/logo.webp",
      "https://example.com/logo.svg",
      "https://cdn.example.com/image?id=123",
    ])("accepts HTTPS URL: %s", (url) => {
      expect(safeBrandLogoUrl(url)).toBe(url);
    });

    it("trims surrounding whitespace", () => {
      expect(safeBrandLogoUrl("  https://example.com/logo.png  ")).toBe(
        "https://example.com/logo.png",
      );
    });

    it("normalizes hostname and protocol", () => {
      expect(safeBrandLogoUrl("HTTPS://EXAMPLE.COM/logo.png")).toBe(
        "https://example.com/logo.png",
      );
    });

    it.each([
      null,
      undefined,
      "",
      " ",
      123,
      {},
      [],
      "logo.png",
      "/images/logo.png",
      "//example.com/logo.png",
      "http://example.com/logo.png",
      "javascript:alert(1)",
      "data:image/png;base64,AAAA",
      "file:///logo.png",
      "ftp://example.com/logo.png",
      "blob:https://example.com/id",
      "https://",
      "https://user@example.com/logo.png",
      "https://user:pass@example.com/logo.png",
      "https://example.com/lo\ngo.png",
      "https://example.com/lo\tgo.png",
      "https://example.com\\logo.png",
    ])("rejects unsafe input: %s", (value) => {
      expect(safeBrandLogoUrl(value)).toBeNull();
    });

    it("rejects excessively long URLs", () => {
      const url =
        "https://example.com/" + "a".repeat(MAX_BRAND_LOGO_URL_LENGTH);

      expect(safeBrandLogoUrl(url)).toBeNull();
    });

    it("accepts URLs within the length limit", () => {
      const prefix = "https://example.com/";

      const url =
        prefix + "a".repeat(MAX_BRAND_LOGO_URL_LENGTH - prefix.length);

      expect(safeBrandLogoUrl(url)).toBe(url);
    });
  });

  // ========================================
  // VALIDACIÓN DEL NOMBRE COMERCIAL
  // ========================================

  describe("safeBrandName", () => {
    it("preserves a valid business name", () => {
      expect(safeBrandName("Restaurante La Terraza")).toBe(
        "Restaurante La Terraza",
      );
    });

    it("preserves Spanish characters", () => {
      expect(safeBrandName("Café El Rincón")).toBe("Café El Rincón");
    });

    it("removes surrounding whitespace", () => {
      expect(safeBrandName("  Restaurante Central  ")).toBe(
        "Restaurante Central",
      );
    });

    it("normalizes multiple spaces", () => {
      expect(safeBrandName("Café     Central")).toBe("Café Central");
    });

    it("normalizes control characters", () => {
      expect(safeBrandName("Café\nCentral\tNeiva")).toBe("Café Central Neiva");
    });

    it.each([null, undefined, "", " ", "\n\t", 123, {}, []])(
      "uses default branding for %s",
      (value) => {
        expect(safeBrandName(value)).toBe("Kodelia Gastro");
      },
    );

    it("supports a custom fallback", () => {
      expect(safeBrandName(null, "Mi Restaurante")).toBe("Mi Restaurante");
    });

    it("preserves names containing symbols", () => {
      expect(safeBrandName("Coffee & Bakery")).toBe("Coffee & Bakery");
    });
  });
});
