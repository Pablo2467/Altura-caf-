import { describe, expect, it } from "vitest";

import {
  DEFAULT_BRAND_COLOR,
  safeColor,
  contrastRatio,
  readableText,
  brandingStyle,
} from "./branding";

describe("Kodelia Gastro - Branding", () => {
  describe("safeColor", () => {
    it("accepts valid hexadecimal colors", () => {
      expect(safeColor("#123456")).toBe("#123456");
    });

    it("normalizes uppercase hexadecimal colors", () => {
      expect(safeColor("#ABCDEF")).toBe("#abcdef");
    });

    it.each([
      null,
      undefined,
      "",
      "red",
      "#fff",
      "#12345",
      "#1234567",
      "#zzzzzz",
      123456,
      {},
      "rgb(255, 0, 0)",
      "url(https://example.com)",
      "#ffffff; color: red",
    ])("rejects invalid color: %s", (value) => {
      expect(safeColor(value)).toBe(DEFAULT_BRAND_COLOR);
    });
  });

  describe("contrastRatio", () => {
    it("returns maximum contrast for black and white", () => {
      expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    });

    it("returns 1 for identical colors", () => {
      expect(contrastRatio("#123456", "#123456")).toBeCloseTo(1, 5);
    });

    it("is symmetrical", () => {
      expect(contrastRatio("#ffffff", "#123456")).toBeCloseTo(
        contrastRatio("#123456", "#ffffff"),
        5,
      );
    });
  });

  describe("readableText", () => {
    it("uses black text for light backgrounds", () => {
      expect(readableText("#ffffff")).toBe("#000000");
    });

    it("uses white text for dark backgrounds", () => {
      expect(readableText("#000000")).toBe("#ffffff");
    });

    it.each([
      "#e5b577",
      "#ffffff",
      "#000000",
      "#ffff00",
      "#ff0000",
      "#00ff00",
      "#0000ff",
      "#2563eb",
      "#166534",
      "#9333ea",
      "#777777",
      "#808080",
    ])("provides readable text for %s", (color) => {
      const foreground = readableText(color);

      expect(contrastRatio(foreground, color)).toBeGreaterThanOrEqual(4.5);
    });
  });

  describe("brandingStyle", () => {
    const lightBackgrounds = ["#f7f6f2", "#ffffff", "#eeebe5"];

    const darkBackgrounds = ["#111311", "#1b1e1b", "#252925"];

    it("preserves the selected brand action color", () => {
      const style = brandingStyle("#2563eb") as Record<string, string>;

      expect(style["--brand-action"]).toBe("#2563eb");
    });

    it("uses the default color for invalid input", () => {
      const style = brandingStyle("invalid") as Record<string, string>;

      expect(style["--brand-action"]).toBe(DEFAULT_BRAND_COLOR);
    });

    it.each([
      "#e5b577",
      "#ffffff",
      "#000000",
      "#ffff00",
      "#ff0000",
      "#00ff00",
      "#0000ff",
      "#2563eb",
      "#166534",
      "#9333ea",
      "#777777",
      "#808080",
    ])("generates accessible branding for %s", (color) => {
      const style = brandingStyle(color) as Record<string, string>;

      const action = style["--brand-action"];
      const onAction = style["--brand-on-action"];
      const light = style["--brand-accent-light"];
      const dark = style["--brand-accent-dark"];

      expect(contrastRatio(onAction, action)).toBeGreaterThanOrEqual(4.5);

      for (const background of lightBackgrounds) {
        expect(contrastRatio(light, background)).toBeGreaterThanOrEqual(4.5);
      }

      for (const background of darkBackgrounds) {
        expect(contrastRatio(dark, background)).toBeGreaterThanOrEqual(4.5);
      }
    });
  });
});
