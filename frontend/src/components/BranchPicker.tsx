import { useTranslation } from "react-i18next";
import type { Branch } from "../types";
import ProductImage from "./ProductImage";

interface Props {
  branches: Branch[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  onClose?: () => void;
}

export default function BranchPicker({
  branches,
  selectedId,
  onSelect,
  onClose,
}: Props) {
  const { t } = useTranslation();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3">
      <div role="dialog" aria-modal="true" aria-label={t("chooseBranch")} className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-line bg-surface p-4 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-2xl font-semibold text-ink">
              {t("chooseBranch")}
            </h2>
            <p className="text-sm text-muted">
              {t("chooseBranchSub")}
            </p>
          </div>
          {onClose && selectedId && (
            <button
              onClick={onClose}
              className="grid size-11 shrink-0 place-items-center rounded-lg text-2xl leading-none text-muted hover:bg-raised"
              aria-label={t("ui.close")}
            >
              ×
            </button>
          )}
        </div>

        <div className="space-y-3">
          {branches.map((b) => (
            <button
              key={b.id}
              onClick={() => onSelect(b.id)}
              className={`w-full rounded-2xl border p-4 text-left transition hover:border-caramelo ${
                b.id === selectedId
                  ? "border-caramelo bg-caramelo/10"
                  : "border-line"
              }`}
            >
              <ProductImage
                src={b.imageUrl}
                alt={b.name}
                fallback="☕"
                className="mb-3 h-24 w-full rounded-xl"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">{b.name}</span>
                <span
                  className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
                    b.isOpen
                      ? "bg-emerald-500/10 text-tone-green"
                      : "bg-red-500/10 text-tone-red"
                  }`}
                >
                  {b.isOpen ? t("open") : t("closed")}
                </span>
              </div>
              <p className="mt-1 text-sm text-muted">📍 {b.address}</p>
              <p className="mt-1 text-xs text-muted">
                🕒{" "}
                {b.isOpen
                  ? t("until", { time: b.closeTime })
                  : t("opensAt", { time: b.openTime })}
              </p>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
