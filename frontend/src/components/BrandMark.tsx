
import { useState } from 'react';

import type { ReactNode } from 'react';

import type {
  BrandIcon,
  BrandIdentity,
} from '../types/branding';

// ========================================
// ICONOS DE IDENTIDAD COMERCIAL
// ========================================

const paths: Record<BrandIcon, ReactNode> = {
  store: (
    <>
      <path d="M3 9l2-5h14l2 5" />
      <path d="M3 9v2a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0V9" />
      <path d="M5 14v7h14v-7" />
      <path d="M10 21v-6h4v6" />
    </>
  ),

  coffee: (
    <>
      <path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" />
      <path d="M17 10h2a3 3 0 0 1 0 6h-2" />
      <path d="M3 22h18M8 3v3m5-3v3" />
    </>
  ),

  restaurant: (
    <>
      <path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v19" />
      <path d="M20 3c-4 2-5 5-5 9h5M20 3v19" />
    </>
  ),

  burger: (
    <>
      <path d="M3 10a9 7 0 0 1 18 0H3Z" />
      <path d="M3 14h18M5 18h14a2 2 0 0 1 0 4H5a2 2 0 0 1 0-4Z" />
      <path d="M8 6h.1M12 5h.1M16 6h.1" />
    </>
  ),

  pizza: (
    <>
      <path d="M3 4a22 22 0 0 1 18 18L3 4Z" />
      <path d="M7 5c5 1 10 6 12 12" />
      <circle cx="10" cy="9" r="1" />
      <circle cx="14" cy="14" r="1" />
    </>
  ),

  bakery: (
    <>
      <path d="M4 8c3-5 13-5 16 0l-4 7-4-3-4 3Z" />
      <path d="M4 8 2 15l6 6 4-3 4 3 6-6-2-7" />
      <path d="m8 15 4 3 4-3M8 5l4 7 4-7" />
    </>
  ),

  icecream: (
    <>
      <path d="m7 13 5 9 5-9" />
      <path d="M7 13a4 4 0 0 1-1-8 6 6 0 0 1 12 0 4 4 0 0 1-1 8Z" />
    </>
  ),

  bar: (
    <>
      <path d="M7 3h10l1 6a6 6 0 0 1-12 0Z" />
      <path d="M7 8h10M12 15v7M8 22h8" />
    </>
  ),
};

function secureLogo(
  value: string | null | undefined,
): string | null {
  if (!value) {
    return null;
  }

  try {
    const url = new URL(value.trim());

    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      url.href.length > 2048
    ) {
      return null;
    }

    return url.href;
  } catch {
    return null;
  }
}

function BusinessIcon({
  icon,
}: {
  icon: BrandIcon;
}) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      className="h-3/5 w-3/5"
    >
      {paths[icon] ?? paths.store}
    </svg>
  );
}

function LogoContent({
  url,
  icon,
}: {
  url: string | null;
  icon: BrandIcon;
}) {
  const [failed, setFailed] =
    useState(false);

  if (url && !failed) {
    return (
      <img
        src={url}
        alt=""
        referrerPolicy="no-referrer"
        className="size-full object-contain"
        onError={() => setFailed(true)}
      />
    );
  }

  return <BusinessIcon icon={icon} />;
}


interface BrandMarkProps {
  branding?: BrandIdentity | null;
  className?: string;
}

export default function BrandMark({
  branding,
  className = 'size-11',
}: BrandMarkProps) {
  const logo = secureLogo(
    branding?.logoUrl,
  );

  const icon =
    branding?.fallbackIcon ?? 'store';

  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center overflow-hidden rounded-xl bg-action text-on-action ${className}`}
    >
      <LogoContent
        key={`${logo ?? 'fallback'}-${icon}`}
        url={logo}
        icon={icon}
      />
    </span>
  );
}
