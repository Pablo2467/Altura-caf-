import type { CSSProperties } from "react";

export const DEFAULT_BRAND_COLOR = "#e5b577";

type RGB = [number, number, number];

export function safeColor(value: unknown): string {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value)
    ? value.toLowerCase()
    : DEFAULT_BRAND_COLOR;
}

function rgb(hex: string): RGB {
  const value = safeColor(hex);

  return [
    parseInt(value.slice(1, 3), 16),
    parseInt(value.slice(3, 5), 16),
    parseInt(value.slice(5, 7), 16),
  ];
}

function hex(value: RGB): string {
  return (
    "#" +
    value.map((part) => Math.round(part).toString(16).padStart(2, "0")).join("")
  );
}

function luminance(color: string): number {
  const [r, g, b] = rgb(color).map((part) => {
    const n = part / 255;

    return n <= 0.04045 ? n / 12.92 : Math.pow((n + 0.055) / 1.055, 2.4);
  });

  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}

export function contrastRatio(foreground: string, background: string): number {
  const a = luminance(foreground);
  const b = luminance(background);

  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function readableText(color: string): string {
  const whiteContrast = contrastRatio("#ffffff", color);

  const blackContrast = contrastRatio("#000000", color);

  return whiteContrast >= blackContrast ? "#ffffff" : "#000000";
}

function mix(color: string, target: string, amount: number): string {
  const a = rgb(color);
  const b = rgb(target);

  return hex([
    a[0] + (b[0] - a[0]) * amount,
    a[1] + (b[1] - a[1]) * amount,
    a[2] + (b[2] - a[2]) * amount,
  ]);
}

function accessibleAccent(color: string, dark: boolean): string {
  const backgrounds = dark
    ? ["#111311", "#1b1e1b", "#252925"]
    : ["#f7f6f2", "#ffffff", "#eeebe5"];

  const target = dark ? "#ffffff" : "#000000";

  for (let step = 0; step <= 20; step++) {
    const candidate = mix(color, target, step / 20);

    const accessible = backgrounds.every(
      (background) => contrastRatio(candidate, background) >= 4.5,
    );

    if (accessible) {
      return candidate;
    }
  }

  return target;
}

export function brandingStyle(value: string): CSSProperties {
  const color = safeColor(value);

  return {
    "--brand-action": color,

    "--brand-on-action": readableText(color),

    "--brand-accent-light": accessibleAccent(color, false),

    "--brand-accent-dark": accessibleAccent(color, true),
  } as CSSProperties;
}
