
import { useEffect } from "react";

import type { BrandIdentity } from "../types/branding";

import {
  safeBrandLogoUrl,
  safeBrandName,
} from "../utils/brandSecurity";

// ========================================
// IDENTIDAD PREDETERMINADA
// ========================================

const DEFAULT_TITLE = "Kodelia Gastro";

const DEFAULT_FAVICON =
  `${import.meta.env.BASE_URL}kodelia.svg`;

// ========================================
// HOOK DE IDENTIDAD DEL DOCUMENTO
// ========================================

export function useBrandDocument(
  branding?: BrandIdentity | null,
) {
  const name = safeBrandName(
    branding?.name,
    DEFAULT_TITLE,
  );

  const logo = safeBrandLogoUrl(
    branding?.logoUrl,
  );

  useEffect(() => {
    let active = true;

    let favicon =
      document.querySelector<HTMLLinkElement>(
        "#kodelia-favicon",
      );

    if (!favicon) {
      favicon = document.createElement("link");

      favicon.id = "kodelia-favicon";

      favicon.rel = "icon";

      document.head.appendChild(favicon);
    }

    const element = favicon;

    // ========================================
    // TÍTULO DEL DOCUMENTO
    // ========================================

    document.title =
      name !== DEFAULT_TITLE
        ? `${name} | ${DEFAULT_TITLE}`
        : DEFAULT_TITLE;

    // ========================================
    // FAVICON PREDETERMINADO
    // ========================================

    element.type = "image/svg+xml";

    element.href = DEFAULT_FAVICON;

    element.referrerPolicy = "no-referrer";

    let image: HTMLImageElement | null = null;

    // ========================================
    // CARGAR LOGOTIPO PERSONALIZADO
    // ========================================

    if (logo) {
      image = new Image();

      image.referrerPolicy = "no-referrer";

      image.onload = () => {
        if (!active) {
          return;
        }

        element.removeAttribute("type");

        element.href = logo;
      };

      image.onerror = () => {
        if (!active) {
          return;
        }

        element.type = "image/svg+xml";

        element.href = DEFAULT_FAVICON;
      };

      image.src = logo;
    }

    // ========================================
    // LIMPIEZA DEL EFECTO
    // ========================================

    return () => {
      active = false;

      if (image) {
        image.onload = null;

        image.onerror = null;
      }

      document.title = DEFAULT_TITLE;

      element.type = "image/svg+xml";

      element.href = DEFAULT_FAVICON;
    };
  }, [name, logo]);
}
