import BrandMark from "./BrandMark";

import type { BrandIdentity } from "../types/branding";

interface BrandProps {
  branding?: BrandIdentity | null;
}

export default function Brand({ branding }: BrandProps) {
  const name = branding?.name?.trim() || "Kodelia Gastro";

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <BrandMark branding={branding} className="size-11" />

      <div className="min-w-0">
        <span className="block truncate text-sm font-bold leading-tight text-ink sm:text-base">
          {name}
        </span>

        <span className="block text-[10px] font-medium tracking-wide text-muted">
          Powered by Kodelia Gastro
        </span>
      </div>
    </div>
  );
}
