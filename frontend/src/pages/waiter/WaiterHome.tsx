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

const STATUS_ICONS: Record<TableVisual, IconName> = {
  free: "table",
  pending: "clock",
  preparing: "coffee",
  ready: "bell",
  served: "check",
};

export default function WaiterHome() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);

  const [filter, setFilter] = useState<TableVisual | "all">("all");

  const [search, setSearch] = useState("");

  const tables = useQuery({
    queryKey: ["tables"],
    queryFn: () => apiGet<TableSummary[]>("/tables"),
    refetchInterval: 5000,
  });

  const list = tables.data ?? [];
  const ready = tables.isSuccess;

  const num = (n: number) => (ready ? n : "–");

  const counts: Record<TableVisual, number> = {
    free: 0,
    pending: 0,
    preparing: 0,
    ready: 0,
    served: 0,
  };

  list.forEach((tb) => counts[visualOf(tb)]++);

  const openTotal = list.reduce((sum, tb) => sum + tb.total, 0);

  const shown = list
    .filter((tb) => {
      const matchesStatus = filter === "all" || visualOf(tb) === filter;

      const matchesSearch = String(tb.number)
        .padStart(2, "0")
        .includes(search.trim());

      return matchesStatus && matchesSearch;
    })
    .sort((a, b) => a.number - b.number);

  const kpis: {
    label: string;
    value: string | number;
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
    <div className="space-y-5 sm:space-y-7">
      {/* Encabezado */}

      <header className="kg-header flex flex-wrap items-end justify-between gap-4">
        <div>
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
          <span
            role="status"
            className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-xs text-muted"
          >
            <span
              className={`size-2 rounded-full ${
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

          <button
            onClick={() => tables.refetch()}
            disabled={tables.isFetching}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-muted transition hover:bg-raised disabled:opacity-50"
          >
            <Icon
              name="refresh"
              className={`size-4 ${tables.isFetching ? "animate-spin" : ""}`}
            />

            {t("waiter.refresh")}
          </button>
        </div>
      </header>

      {/* Indicadores operativos */}

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4 sm:gap-3">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className={`kg-kpi ${kpi.tone} min-w-0 rounded-2xl p-3 sm:p-5`}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <span className="kg-kpi-icon">
                <Icon name={kpi.icon} className="size-5" />
              </span>

              <span
                aria-hidden="true"
                className="kg-state-bar size-1.5 rounded-full"
              />
            </div>

            <p className="break-words text-xl font-bold tracking-tight tabular-nums sm:text-2xl">
              {kpi.value}
            </p>

            <p className="mt-1 text-xs font-medium text-muted">{kpi.label}</p>
          </div>
        ))}
      </div>

      {/* Aviso prioritario */}

      {ready && counts.ready > 0 && (
        <button
          onClick={() => {
            setFilter("ready");
            setSearch("");
          }}
          className="kg-ready kg-column-header group flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3 text-left"
        >
          <span className="flex min-w-0 items-center gap-3">
            <span className="kg-kpi-icon">
              <Icon name="bell" />
            </span>

            <span className="text-sm font-semibold">
              {t("waiter.readyBanner", {
                count: counts.ready,
              })}
            </span>
          </span>

          <span className="inline-flex items-center gap-2 text-sm font-semibold">
            {t("waiter.seeReady")}

            <Icon
              name="arrow"
              className="size-4 transition-transform group-hover:translate-x-1"
            />
          </span>
        </button>
      )}

      {/* Búsqueda y filtros */}

      <section className="space-y-3">
        <div className="relative max-w-sm">
          <Icon
            name="search"
            className="pointer-events-none absolute left-3 top-3.5 size-5 text-muted"
          />

          <input
            type="text"
            inputMode="numeric"
            aria-label={t("premium.searchTable")}
            placeholder={t("premium.searchTable")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="min-h-12 w-full rounded-xl border border-line bg-surface pl-11 pr-4 text-sm text-ink placeholder:text-muted"
          />
        </div>

        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-2">
          <button
            onClick={() => setFilter("all")}
            aria-pressed={filter === "all"}
            className={`min-h-11 shrink-0 rounded-xl px-4 text-sm font-semibold ${
              filter === "all"
                ? "bg-inverse text-on-inverse"
                : "border border-line bg-surface text-muted"
            }`}
          >
            {t("waiter.filterAll")} · {num(list.length)}
          </button>

          {VISUAL_ORDER.map((k) => (
            <button
              key={k}
              onClick={() => setFilter(k)}
              aria-pressed={filter === k}
              className={`inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm font-medium ${
                filter === k
                  ? TABLE_VISUALS[k].chipOn
                  : TABLE_VISUALS[k].chipOff
              }`}
            >
              <Icon name={STATUS_ICONS[k]} className="size-4" />
              {t(`waiter.states.${k}`)} · {num(counts[k])}
            </button>
          ))}
        </div>
      </section>

      <StateBlock
        loading={tables.isLoading}
        error={tables.isError}
        onRetry={() => tables.refetch()}
      />

      {ready && shown.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line p-8 text-center text-sm text-muted">
          {t("premium.noSearchTables")}
        </div>
      )}

      {/* Cuadrícula de mesas */}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {shown.map((tb) => {
          const kind = visualOf(tb);
          const v = TABLE_VISUALS[kind];

          const occupied = tb.status === "OCCUPIED";

          return (
            <button
              key={tb.id}
              onClick={() => navigate(`/waiter/table/${tb.id}`)}
              className={`group flex min-h-48 min-w-0 flex-col rounded-2xl p-3 text-left sm:p-4 ${v.card}`}
            >
              <div className="flex w-full items-center justify-between">
                <span
                  className={`grid size-9 place-items-center rounded-xl ${v.badge}`}
                >
                  <Icon name={STATUS_ICONS[kind]} className="size-4" />
                </span>

                <Icon
                  name="arrow"
                  className="size-4 text-muted transition-transform group-hover:translate-x-1"
                />
              </div>

              <div className="mt-4">
                <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">
                  {t("ui.tableLabel")}
                </p>

                <p className="mt-1 text-4xl font-bold tracking-tight tabular-nums">
                  {String(tb.number).padStart(2, "0")}
                </p>
              </div>

              <span
                className={`mt-2 self-start rounded-lg px-2 py-1 text-[11px] font-semibold ${v.badge}`}
              >
                {t(`waiter.states.${kind}`)}
              </span>

              <div className="mt-auto w-full pt-4">
                <div className="border-t border-line pt-3">
                  {occupied ? (
                    <>
                      <p className="break-words text-base font-semibold tabular-nums">
                        {formatMoney(tb.total, lang)}
                      </p>

                      <p className="mt-1 flex items-center gap-1 text-xs text-muted">
                        <Icon name="clock" className="size-3" />

                        {t("waiter.since", {
                          min: minutesSince(tb.openedAt),
                        })}
                      </p>
                    </>
                  ) : (
                    <p className="text-xs font-medium text-tone-green">
                      {t("premium.newTable")}
                    </p>
                  )}
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
