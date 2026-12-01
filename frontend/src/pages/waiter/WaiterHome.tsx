import { useState } from "react";

import { Link, useNavigate, useSearchParams } from "react-router-dom";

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

import RushPanel from "./RushPanel";

type WaiterView = "rush" | "tables" | "mine";

const STATUS_ICONS: Record<TableVisual, IconName> = {
  free: "table",
  pending: "clock",
  preparing: "coffee",
  ready: "bell",
  served: "check",
  cleaning: "refresh",
};

export default function WaiterHome() {
  const { t, i18n } = useTranslation();

  const lang = i18n.resolvedLanguage;
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const user = useAuthStore((s) => s.user);

  const requestedView = params.get("view");

  const view: WaiterView =
    requestedView === "tables"
      ? "tables"
      : requestedView === "mine"
        ? "mine"
        : "rush";

  const rawTable = Number(params.get("table"));

  const selectedTable =
    Number.isInteger(rawTable) && rawTable > 0 ? rawTable : undefined;

  const [filter, setFilter] = useState<TableVisual | "all">("all");

  const [search, setSearch] = useState("");

  const tables = useQuery({
    queryKey: ["tables", user?.id, user?.branchId],
    queryFn: () => apiGet<TableSummary[]>("/tables"),
    enabled: view === "tables" && Boolean(user?.branchId),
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
    cleaning: 0,
  };

  list.forEach((table) => {
    counts[visualOf(table)]++;
  });

  const occupiedCount = list.filter(
    (table) => table.status === "OCCUPIED",
  ).length;

  const openTotal = list.reduce((sum, table) => sum + table.total, 0);

  const shown = list
    .filter((table) => {
      const statusMatch = filter === "all" || visualOf(table) === filter;

      const searchMatch = String(table.number)
        .padStart(2, "0")
        .includes(search.trim());

      return statusMatch && searchMatch;
    })
    .sort((a, b) => a.number - b.number);

  const tabs: {
    view: WaiterView;
    label: string;
    icon: IconName;
  }[] = [
    {
      view: "rush",
      label: t("rush.title"),
      icon: "bell",
    },
    {
      view: "tables",
      label: t("rush.tables"),
      icon: "table",
    },
    {
      view: "mine",
      label: t("rush.mine"),
      icon: "check",
    },
  ];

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
      value: num(occupiedCount),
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
      label: t("rush.cleaningCount"),
      value: num(counts.cleaning),
      icon: "refresh",
      tone: "kg-gold",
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
      {/* NAVEGACION */}

      <nav
        aria-label={t("rush.center")}
        className="no-scrollbar flex gap-2 overflow-x-auto rounded-2xl border border-line bg-surface p-2 pb-3"
      >
        {tabs.map((tab) => (
          <Link
            key={tab.view}
            to={`/waiter?view=${tab.view}`}
            aria-current={view === tab.view ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl px-4 py-2 text-sm font-bold ${
              view === tab.view
                ? "kg-gold kg-play-action"
                : "text-muted hover:bg-raised hover:text-ink"
            }`}
          >
            <Icon name={tab.icon} className="size-5" />
            {tab.label}
          </Link>
        ))}
      </nav>

      {view !== "tables" ? (
        <RushPanel mineOnly={view === "mine"} tableId={selectedTable} />
      ) : !user?.branchId ? (
        <p className="rounded-xl border border-line bg-surface p-4 text-muted">
          {t("rush.noBranch")}
        </p>
      ) : (
        <>
          {/* ENCABEZADO */}

          <header className="kg-header flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="kg-eyebrow mb-2">{t("premium.service")}</p>

              <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                {t("waiter.title")}
              </h1>

              <p className="mt-2 text-sm text-muted">
                {t("waiter.hello", { name: user?.name })}
                {" · "}
                {t("waiter.subtitle")}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span
                role="status"
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-xs text-muted"
              >
                <span
                  aria-hidden="true"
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
                type="button"
                onClick={() => tables.refetch()}
                disabled={tables.isFetching}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs font-semibold disabled:opacity-50"
              >
                <Icon
                  name="refresh"
                  className={`size-4 ${
                    tables.isFetching ? "animate-spin" : ""
                  }`}
                />

                {t("waiter.refresh")}
              </button>
            </div>
          </header>

          {/* INDICADORES */}

          <div className="grid grid-cols-2 gap-3 pb-1 md:grid-cols-3 xl:grid-cols-5">
            {kpis.map((kpi) => (
              <div
                key={kpi.label}
                className={`${kpi.tone} kg-play-kpi min-w-0 rounded-xl p-3 sm:rounded-2xl sm:p-4`}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span className="kg-play-icon size-10">
                    <Icon name={kpi.icon} className="size-5" />
                  </span>

                  <div className="min-w-0 flex-1 basis-20">
                    <p className="kg-play-ink wrap-break-word text-xl font-extrabold tabular-nums sm:text-2xl">
                      {kpi.value}
                    </p>

                    <p className="kg-play-muted mt-1 wrap-break-word text-xs font-semibold">
                      {kpi.label}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* PEDIDOS LISTOS */}

          {ready && counts.ready > 0 && (
            <button
              type="button"
              onClick={() => {
                setFilter("ready");
                setSearch("");
              }}
              className="kg-ready kg-play-card flex w-full flex-wrap items-center justify-between gap-3 rounded-2xl p-4 text-left"
            >
              <span className="flex items-center gap-3">
                <span className="kg-play-icon size-10">
                  <Icon name="bell" className="size-5" />
                </span>

                <span className="font-bold">
                  {t("waiter.readyBanner", {
                    count: counts.ready,
                  })}
                </span>
              </span>

              <span className="kg-play-action rounded-lg px-3 py-2 text-xs">
                {t("waiter.seeReady")}
              </span>
            </button>
          )}

          {/* BUSCADOR */}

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
                onChange={(event) => setSearch(event.target.value)}
                className="min-h-12 w-full rounded-xl border border-line bg-surface pl-11 pr-4 text-sm text-ink placeholder:text-muted"
              />
            </div>

            <div className="no-scrollbar flex gap-2 overflow-x-auto px-1 pb-3 pt-1">
              <button
                type="button"
                onClick={() => setFilter("all")}
                aria-pressed={filter === "all"}
                className={`min-h-11 shrink-0 whitespace-nowrap rounded-xl border px-4 text-sm font-bold ${
                  filter === "all"
                    ? "border-transparent bg-inverse text-on-inverse"
                    : "border-line bg-surface text-muted"
                }`}
              >
                {t("waiter.filterAll")} · {num(list.length)}
              </button>

              {VISUAL_ORDER.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setFilter(kind)}
                  aria-pressed={filter === kind}
                  className={`${TABLE_VISUALS[kind].filledChip} inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3 text-sm`}
                >
                  <Icon name={STATUS_ICONS[kind]} className="size-4" />

                  {t(`waiter.states.${kind}`)}
                  {" · "}
                  {num(counts[kind])}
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
            <p className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">
              {t("premium.noSearchTables")}
            </p>
          )}

          {/* CUADRICULA DE MESAS */}

          <div className="grid grid-cols-2 gap-3 pb-2 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
            {ready &&
              shown.map((table) => {
                const kind = visualOf(table);
                const v = TABLE_VISUALS[kind];

                const occupied = table.status === "OCCUPIED";

                const cleaning = table.status === "CLEANING";

                const actionLabel = cleaning
                  ? t("rush.cleanTable")
                  : !occupied
                    ? t("premium.newTable")
                    : kind === "served"
                      ? t("premium.viewTable")
                      : t("waiter.viewOrder");

                return (
                  <button
                    key={table.id}
                    type="button"
                    onClick={() =>
                      navigate(
                        cleaning
                          ? `/waiter?view=rush&table=${table.id}`
                          : `/waiter/table/${table.id}`,
                      )
                    }
                    className={`${v.filledCard} group flex min-h-48 min-w-0 flex-col gap-2 rounded-2xl p-3 text-left sm:p-4`}
                  >
                    <span className="flex w-full items-center justify-between">
                      <span className={`${v.filledIcon} size-9`}>
                        <Icon name={STATUS_ICONS[kind]} className="size-5" />
                      </span>

                      <Icon name="arrow" className="kg-play-muted size-4" />
                    </span>

                    <span className="mt-1 block">
                      <span className="kg-play-muted block text-[10px] font-bold uppercase tracking-widest">
                        {t("ui.tableLabel")}
                      </span>

                      <span className="kg-play-ink mt-1 block text-4xl font-extrabold leading-none tracking-tight tabular-nums">
                        {String(table.number).padStart(2, "0")}
                      </span>
                    </span>

                    <span
                      className={`${v.filledBadge} self-start rounded-lg px-2.5 py-1 text-xs`}
                    >
                      {t(`waiter.states.${kind}`)}
                    </span>

                    <span className="mt-auto flex w-full flex-col pt-2">
                      {occupied && (
                        <span className="kg-play-divider mb-2 block border-t pt-2">
                          <span className="kg-play-ink block wrap-break-word text-base font-extrabold tabular-nums">
                            {formatMoney(table.total, lang)}
                          </span>

                          <span className="kg-play-muted mt-1 flex items-center gap-1 text-xs font-medium">
                            <Icon name="clock" className="size-3.5 shrink-0" />

                            {t("waiter.since", {
                              min: minutesSince(table.openedAt),
                            })}
                          </span>
                        </span>
                      )}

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
        </>
      )}
    </div>
  );
}
