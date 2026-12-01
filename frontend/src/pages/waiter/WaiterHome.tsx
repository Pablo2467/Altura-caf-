import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";

import { apiGet } from "../../services/api";
import { useAuthStore } from "../../stores/authStore";

import type { TableSummary } from "../../types";

import { formatMoney, minutesSince } from "../../utils/format";

import { TABLE_VISUALS, VISUAL_ORDER, visualOf } from "../../utils/tableStatus";

import type { TableVisual } from "../../utils/tableStatus";

import StateBlock from "../../components/StateBlock";

import Icon from "../../components/Icon";

import type { IconName } from "../../components/Icon";

/* ============================================
   ICONOGRAFÍA DE ESTADOS
   ============================================ */

const STATUS_ICONS: Record<TableVisual, IconName> = {
  free: "table",
  pending: "clock",
  preparing: "coffee",
  ready: "bell",
  served: "check",
};

/* ============================================
   PANEL DEL MESERO
   ============================================ */

export default function WaiterHome() {
  const { t, i18n } = useTranslation();

  const lang = i18n.resolvedLanguage;

  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);

  const [filter, setFilter] = useState<TableVisual | "all">("all");

  const [search, setSearch] = useState("");

  /* ==========================================
     CONSULTA DE MESAS
     ========================================== */

  const tables = useQuery({
    queryKey: ["tables"],

    queryFn: () => apiGet<TableSummary[]>("/tables"),

    refetchInterval: 5000,
  });

  const list = tables.data ?? [];

  const ready = tables.isSuccess;

  const num = (n: number) => (ready ? n : "–");

  /* ==========================================
     CONTADORES OPERATIVOS
     ========================================== */

  const counts: Record<TableVisual, number> = {
    free: 0,
    pending: 0,
    preparing: 0,
    ready: 0,
    served: 0,
  };

  list.forEach((tb) => {
    counts[visualOf(tb)]++;
  });

  const openTotal = list.reduce((sum, tb) => sum + tb.total, 0);

  /* ==========================================
     BÚSQUEDA Y FILTROS
     ========================================== */

  const searchValue = search.trim();

  const shown = list
    .filter((tb) => {
      const matchesStatus = filter === "all" || visualOf(tb) === filter;

      const matchesSearch = String(tb.number)
        .padStart(2, "0")
        .includes(searchValue);

      return matchesStatus && matchesSearch;
    })
    .sort((a, b) => a.number - b.number);

  /* ==========================================
     INDICADORES SUPERIORES
     ========================================== */

  const kpis: {
    label: string;
    value: number | string;
    icon: IconName;
    tone: string;
  }[] = [
    {
      label: t("premium.available"),
      value: num(counts.free),
      icon: "table",
      tone: "kg-free",
    },
    {
      label: t("ui.occupied"),
      value: num(list.length - counts.free),
      icon: "staff",
      tone: "kg-pending",
    },
    {
      label: t("premium.ready"),
      value: num(counts.ready),
      icon: "bell",
      tone: "kg-ready",
    },
    {
      label: t("waiter.openAccounts"),
      value: ready ? formatMoney(openTotal, lang) : "–",
      icon: "receipt",
      tone: "kg-gold",
    },
  ];

  return (
    <div className="kg-ops min-w-0 space-y-5 sm:space-y-6">
      {/* =====================================
          ENCABEZADO
          ===================================== */}

      <header className="kg-header flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="kg-eyebrow mb-2">{t("premium.service")}</p>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t("waiter.title")}
          </h1>

          <p className="mt-2 text-sm text-muted">
            {t("waiter.hello", {
              name: user?.name,
            })}{" "}
            · {t("waiter.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Estado de conexión */}

          <span
            role="status"
            className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-xs text-muted"
          >
            <span
              aria-hidden="true"
              className={`size-2 shrink-0 rounded-full ${
                tables.isError
                  ? "bg-red-500"
                  : ready
                    ? "bg-emerald-500"
                    : "bg-amber-500"
              }`}
            />

            {tables.isError
              ? t("ui.liveUnavailable")
              : ready
                ? t("waiter.live")
                : t("ui.liveLoading")}
          </span>

          {/* Actualización manual */}

          <button
            type="button"
            onClick={() => tables.refetch()}
            disabled={tables.isFetching}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-muted transition hover:bg-raised disabled:opacity-50"
          >
            <Icon
              name="refresh"
              className={`size-4 ${tables.isFetching ? "animate-spin" : ""}`}
            />

            {t("waiter.refresh")}
          </button>
        </div>
      </header>

      {/* =====================================
          INDICADORES OPERATIVOS
          ===================================== */}

      <div className="grid grid-cols-2 gap-3 pb-1 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className={`kg-play-kpi ${kpi.tone} min-w-0 rounded-2xl p-3 sm:p-4`}
          >
            <div className="flex min-w-0 flex-wrap items-center gap-3">
              <span className="kg-play-icon size-10 sm:size-11">
                <Icon name={kpi.icon} className="size-5" />
              </span>

              <div className="min-w-0 flex-1 basis-20">
                <p className="kg-play-ink break-words text-xl font-extrabold leading-tight tracking-tight tabular-nums sm:text-2xl">
                  {kpi.value}
                </p>

                <p className="kg-play-muted mt-1 break-words text-xs font-semibold">
                  {kpi.label}
                </p>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* =====================================
          ALERTA DE PEDIDOS LISTOS
          ===================================== */}

      {ready && counts.ready > 0 && (
        <button
          type="button"
          onClick={() => {
            setFilter("ready");
            setSearch("");
          }}
          className="kg-ready kg-play-card group flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-left"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="kg-play-icon size-11">
              <Icon name="bell" className="size-6" />
            </span>

            <span className="min-w-0">
              <span className="kg-play-muted block text-xs font-semibold">
                {t("premium.ready")}
              </span>

              <span className="kg-play-ink mt-1 block text-sm font-bold sm:text-lg">
                {t("waiter.readyBanner", {
                  count: counts.ready,
                })}
              </span>
            </span>
          </span>

          <span className="kg-play-action min-h-10 gap-2 rounded-xl px-4 py-2 text-sm">
            {t("waiter.seeReady")}

            <Icon name="arrow" className="size-4" />
          </span>
        </button>
      )}

      {/* =====================================
          BUSCADOR
          ===================================== */}

      <section className="space-y-3">
        <div className="relative max-w-md">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3 top-3.5 size-5 text-muted"
          />

          <input
            type="search"
            inputMode="numeric"
            aria-label={t("premium.searchTable")}
            placeholder={t("premium.searchTable")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-line bg-surface pl-11 pr-4 text-sm text-ink placeholder:text-muted"
          />
        </div>

        {/* ===================================
            FILTROS DE MESAS
            =================================== */}

        <div className="no-scrollbar flex gap-2 overflow-x-auto px-1 pb-3 pt-1">
          <button
            type="button"
            onClick={() => setFilter("all")}
            aria-pressed={filter === "all"}
            className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-4 text-sm font-bold ${
              filter === "all"
                ? "border-transparent bg-inverse text-on-inverse"
                : "border-line bg-surface text-muted hover:bg-raised"
            }`}
          >
            {t("waiter.filterAll")} · {num(list.length)}
          </button>

          {VISUAL_ORDER.map((k) => (
            <button
              key={k}
              type="button"
              onClick={() => setFilter(k)}
              aria-pressed={filter === k}
              className={`${TABLE_VISUALS[k].filledChip} inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm`}
            >
              <Icon name={STATUS_ICONS[k]} className="size-4" />
              {t(`waiter.states.${k}`)} · {num(counts[k])}
            </button>
          ))}
        </div>
      </section>

      {/* =====================================
          ESTADOS DE CARGA Y ERROR
          ===================================== */}

      <StateBlock
        loading={tables.isLoading}
        error={tables.isError}
        onRetry={() => tables.refetch()}
      />

      {ready && shown.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center">
          <Icon
            name="search"
            className="mx-auto mb-3 size-8 text-muted opacity-50"
          />

          <p className="text-sm text-muted">{t("premium.noSearchTables")}</p>
        </div>
      )}

      {/* =====================================
          CUADRÍCULA DE MESAS
          ===================================== */}

      <div className="grid grid-cols-2 gap-3 pb-2 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
        {shown.map((tb) => {
          const kind = visualOf(tb);

          const v = TABLE_VISUALS[kind];

          const occupied = tb.status === "OCCUPIED";

          const actionLabel = !occupied
            ? t("premium.newTable")
            : kind === "served"
              ? t("premium.viewTable")
              : t("waiter.viewOrder");

          return (
            <button
              key={tb.id}
              type="button"
              onClick={() => navigate(`/waiter/table/${tb.id}`)}
              className={`${v.filledCard} group flex min-h-48 min-w-0 flex-col gap-2 rounded-2xl p-3 text-left sm:p-4`}
            >
              {/* Icono y navegación */}

              <span className="flex w-full items-center justify-between gap-2">
                <span className={`${v.filledIcon} size-9 sm:size-10`}>
                  <Icon name={STATUS_ICONS[kind]} className="size-5" />
                </span>

                <Icon
                  name="arrow"
                  className="kg-play-muted size-4 shrink-0 transition-transform group-hover:translate-x-1"
                />
              </span>

              {/* Número */}

              <span className="mt-1 block">
                <span className="kg-play-muted block text-[10px] font-bold uppercase tracking-widest">
                  {t("ui.tableLabel")}
                </span>

                <span className="kg-play-ink mt-1 block text-4xl font-extrabold leading-none tracking-tight tabular-nums">
                  {String(tb.number).padStart(2, "0")}
                </span>
              </span>

              {/* Estado */}

              <span
                className={`${v.filledBadge} self-start rounded-lg px-2.5 py-1 text-xs`}
              >
                {t(`waiter.states.${kind}`)}
              </span>

              {/* Información de la cuenta */}

              <span className="mt-auto flex w-full flex-col pt-2">
                {occupied && (
                  <span className="kg-play-divider mb-2 block border-t pt-2">
                    <span className="kg-play-ink block break-words text-base font-extrabold tabular-nums sm:text-lg">
                      {formatMoney(tb.total, lang)}
                    </span>

                    <span className="kg-play-muted mt-1 flex items-center gap-1 text-xs font-medium">
                      <Icon name="clock" className="size-3.5 shrink-0" />

                      {t("waiter.since", {
                        min: minutesSince(tb.openedAt),
                      })}
                    </span>
                  </span>
                )}

                {/* Acción visual */}

                <span
                  className={`${v.filledAction} min-h-10 w-full gap-1.5 rounded-xl px-2 py-2 text-center text-xs sm:text-sm`}
                >
                  {actionLabel}

                  <Icon name="arrow" className="size-3.5 shrink-0" />
                </span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
