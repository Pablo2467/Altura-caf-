import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiGet } from "../../services/api";
import type { Branch, Category } from "../../types";
import LanguageSwitcher from "../../components/LanguageSwitcher";
import ThemeSwitcher from "../../components/ThemeSwitcher";
import Brand from "../../components/Brand";
import Icon from "../../components/Icon";
import BranchPicker from "../../components/BranchPicker";
import { Link } from "react-router-dom";
import ProductImage from "../../components/ProductImage";
import StateBlock from "../../components/StateBlock";
import { formatMoney } from "../../utils/format";

const ICONS = ["☕", "🧊", "🥤", "🍰"];

export default function PublicMenu() {
  const { t, i18n } = useTranslation();
  const isEn = i18n.resolvedLanguage === "en";

  const [branchId, setBranchId] = useState<number | null>(() => {
    const saved = localStorage.getItem("branchId");
    return saved ? Number(saved) : null;
  });
  const [pickerOpen, setPickerOpen] = useState(false);
  const [activeCat, setActiveCat] = useState<number | "all">("all");
  const [search, setSearch] = useState("");

  const branches = useQuery({
    queryKey: ["branches"],
    queryFn: () => apiGet<Branch[]>("/public/branches"),
  });
  const menu = useQuery({
    queryKey: ["menu"],
    queryFn: () => apiGet<Category[]>("/public/menu"),
  });

  const branch = branches.data?.find((b) => b.id === branchId) ?? null;
  const showPicker = pickerOpen || (branches.isSuccess && !branch);

  const selectBranch = (id: number) => {
    setBranchId(id);
    localStorage.setItem("branchId", String(id));
    setPickerOpen(false);
  };

  const visible = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (menu.data ?? [])
      .filter((c) => activeCat === "all" || c.id === activeCat)
      .map((c) => ({
        ...c,
        products: c.products.filter(
          (p) => !q || (isEn ? p.nameEn : p.nameEs).toLowerCase().includes(q),
        ),
      }))
      .filter((c) => c.products.length > 0);
  }, [menu.data, activeCat, search, isEn]);

  return (
    <div className="min-h-screen">
      {/* Encabezado */}
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Brand />
          <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
            <Link
              to="/login"
              className="mr-auto inline-flex min-h-11 items-center text-xs font-medium text-accent hover:underline sm:mr-0 sm:text-sm"
            >
              {t("staffAccess")}
            </Link>
            <ThemeSwitcher />
            <LanguageSwitcher />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <section className="my-5 overflow-hidden rounded-3xl border border-line bg-surface p-6 sm:my-8 sm:p-10 lg:p-12">
          <div className="grid items-center gap-6 md:grid-cols-[1fr_200px]">
            <div><p className="mb-3 text-xs font-semibold tracking-[0.2em] text-accent">{t('ui.menuLabel')}</p>
            <h1 className="max-w-xl text-3xl font-semibold leading-tight tracking-tight text-ink sm:text-5xl">{t('heroTitle')}</h1>
            <p className="mt-3 max-w-lg text-sm leading-relaxed text-muted sm:text-base">{t('ui.menuHint')}</p></div>
            <div className="hidden aspect-square place-items-center rounded-full border border-line bg-raised text-accent md:grid"><Icon name="coffee" className="size-24" /></div>
          </div>
        </section>
        <StateBlock loading={branches.isLoading} error={branches.isError} onRetry={() => branches.refetch()} />

        {/* Sede actual */}
        {branch && (
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
            <div>
              <div className="flex items-center gap-2">
                <Icon name="pin" className="size-4 shrink-0 text-accent"/><span className="font-semibold">{branch.name}</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    branch.isOpen
                      ? "bg-emerald-500/10 text-tone-green"
                      : "bg-red-500/10 text-tone-red"
                  }`}
                >
                  {branch.isOpen ? t("open") : t("closed")}
                </span>
              </div>
              <p className="text-sm text-muted">{branch.address}</p>
            </div>
            <button
              onClick={() => setPickerOpen(true)}
              className="min-h-11 rounded-xl border border-line px-4 py-2 text-sm font-semibold text-accent hover:bg-action hover:text-on-action"
            >
              {t("change")}
            </button>
          </div>
        )}

        {/* Categorías y búsqueda */}
        <div className="mb-6 space-y-3">
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2">
            <button
              onClick={() => setActiveCat("all")}
              aria-pressed={activeCat === "all"}
              className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl border border-line px-4 py-2 text-sm font-medium ${
                activeCat === "all"
                  ? "bg-action text-on-action"
                  : "bg-surface text-muted hover:bg-raised"
              }`}
            >
              {t("all")}
            </button>
            {menu.data?.map((c) => (
              <button
                key={c.id}
                onClick={() => setActiveCat(c.id)}
                aria-pressed={activeCat === c.id}
                className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl border border-line px-4 py-2 text-sm font-medium ${
                  activeCat === c.id
                    ? "bg-action text-on-action"
                    : "bg-surface text-muted hover:bg-raised"
                }`}
              >
                {isEn ? c.nameEn : c.nameEs}
              </button>
            ))}
          </div>
          <div className="relative"><Icon name="search" className="pointer-events-none absolute left-3 top-3.5 size-5 text-muted"/><input
            aria-label={t("ui.searchLabel")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("search")}
            className="min-h-12 w-full rounded-xl border border-line bg-surface py-3 pl-11 pr-4 text-ink placeholder:text-muted focus:border-accent"
          /></div>
        </div>

        {/* Estados */}
        <StateBlock
          loading={menu.isLoading}
          error={menu.isError}
          onRetry={() => menu.refetch()}
        />
        {menu.isSuccess && visible.length === 0 && (
          <p className="text-muted">{t("noResults")}</p>
        )}

        {/* Productos */}
        {visible.map((c) => (
          <section key={c.id} className="mb-10">
            <h2 className="mb-4 text-xl font-semibold tracking-tight text-ink sm:text-2xl">
              {isEn ? c.nameEn : c.nameEs}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {c.products.map((p) => (
                <article
                  key={p.id}
                  className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-surface transition hover:border-accent/50"
                >
                  <ProductImage
                    src={p.imageUrl}
                    alt={isEn ? p.nameEn : p.nameEs}
                    fallback={ICONS[(c.sortOrder - 1) % ICONS.length]}
                    className="aspect-[16/10] w-full"
                  />
                  <div className="flex flex-1 flex-col p-4">
                    <h3 className="font-semibold">
                      {isEn ? p.nameEn : p.nameEs}
                    </h3>
                    <p className="mt-1 min-h-10 text-sm text-muted">
                      {isEn ? p.descriptionEn : p.descriptionEs}
                    </p>
                    <p className="mt-auto pt-4 text-lg font-semibold tabular-nums text-accent">
                      {formatMoney(p.price)}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
      </main>

      {/* Selector de sede */}
      {showPicker && branches.data && (
        <BranchPicker
          branches={branches.data}
          selectedId={branchId}
          onSelect={selectBranch}
          onClose={() => setPickerOpen(false)}
        />
      )}
    </div>
  );
}
