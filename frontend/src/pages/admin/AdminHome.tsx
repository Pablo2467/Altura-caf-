import { useState } from "react";
import type { ReactNode } from "react";

import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { useTranslation } from "react-i18next";

import { apiGet } from "../../services/api";

import type { DashboardData, PaymentMethod, RangeKey } from "../../types";

import { formatDay, formatMoney } from "../../utils/format";

import { METHOD_ICON } from "../../utils/payment";

import BarChart from "./BarChart";
import type { Bar } from "./BarChart";

import SalesHistory from "./SalesHistory";

import StateBlock from "../../components/StateBlock";
import Icon from "../../components/Icon";
import type { IconName } from "../../components/Icon";

const RANGES: RangeKey[] = ["today", "7d", "30d"];

const METHOD_BAR: Record<PaymentMethod, string> = {
  CASH: "bg-emerald-400",
  CARD: "bg-sky-400",
  TRANSFER: "bg-violet-400",
};

const METHOD_TONE: Record<PaymentMethod, string> = {
  CASH: "kg-free",
  CARD: "kg-preparing",
  TRANSFER: "kg-ready",
};

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="kg-surface min-w-0 rounded-2xl p-4 sm:p-6">
      <h2 className="mb-5 border-b border-line pb-4 text-base font-semibold tracking-tight text-ink">
        {title}
      </h2>

      {children}
    </section>
  );
}

function Kpi({
  icon,
  label,
  value,
  children,
  tone = "kg-gold",
}: {
  icon: IconName;
  label: string;
  value: string;
  children?: ReactNode;
  tone?: string;
}) {
  return (
    <div className={`kg-kpi ${tone} min-w-0 rounded-2xl p-4 sm:p-5`}>
      <div className="mb-4 flex items-center justify-between gap-2">
        <span className="kg-kpi-icon">
          <Icon name={icon} className="size-5" />
        </span>

        <span aria-hidden="true" className="kg-state-bar size-2 rounded-full" />
      </div>

      <p className="text-xs font-medium text-muted">{label}</p>

      <p className="mt-2 break-words text-2xl font-bold tracking-tight tabular-nums text-ink">
        {value}
      </p>

      {children && <div className="mt-2">{children}</div>}
    </div>
  );
}

function Delta({
  current,
  previous,
  range,
}: {
  current: number;
  previous: number;
  range: RangeKey;
}) {
  const { t } = useTranslation();

  if (previous <= 0) {
    return (
      <p className="mt-1 text-xs text-muted">{t("admin.dash.noPrevious")}</p>
    );
  }

  const pct = Math.round(((current - previous) / previous) * 100);

  const up = pct > 0;
  const down = pct < 0;

  const tone = up ? "kg-free" : down ? "kg-urgent" : "kg-served";

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span
        className={`${tone} kg-state-badge inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold tabular-nums`}
      >
        {up ? "▲" : down ? "▼" : "—"}
        {Math.abs(pct)}%
      </span>

      <span className="text-[11px] text-muted">
        {t(`admin.dash.vsPrev.${range}`)}
      </span>
    </div>
  );
}

/* =========================================
   DASHBOARD ADMINISTRATIVO
   ========================================= */

export default function AdminHome() {
  const { t, i18n } = useTranslation();

  const lang = i18n.resolvedLanguage;
  const isEn = lang === "en";

  const [range, setRange] = useState<RangeKey>("today");

  /* Consulta del dashboard */

  const dash = useQuery({
    queryKey: ["admin-dashboard", range],

    queryFn: () =>
      apiGet<DashboardData>(`/admin/reports/dashboard?range=${range}`),

    refetchInterval: 30000,

    placeholderData: keepPreviousData,
  });

  /*
   * No mostrar estadísticas del periodo anterior
   * como si pertenecieran al nuevo rango seleccionado.
   */

  const d = dash.isPlaceholderData ? undefined : dash.data;

  /* Preparación de los gráficos */

  let hourBars: Bar[] = [];
  let dayBars: Bar[] = [];

  if (d) {
    const withSales = d.byHour.filter((h) => h.orders > 0).map((h) => h.hour);

    const first = Math.min(7, ...withSales);
    const last = Math.max(20, ...withSales);

    hourBars = d.byHour
      .filter((h) => h.hour >= first && h.hour <= last)
      .map((h) => ({
        key: String(h.hour),

        label: `${h.hour}h`,

        value: h.revenue,

        tooltip: `${h.hour}:00 · ${formatMoney(h.revenue, lang)} · ${t(
          "admin.dash.ordersCount",
          {
            count: h.orders,
          },
        )}`,
      }));

    dayBars = d.byDay.map((x) => ({
      key: x.date,

      label: `${x.date.slice(8, 10)}/${x.date.slice(5, 7)}`,

      value: x.revenue,

      tooltip: `${formatDay(x.date, lang)} · ${formatMoney(
        x.revenue,
        lang,
      )} · ${t("admin.dash.ordersCount", {
        count: x.orders,
      })}`,
    }));
  }

  /* Ticket promedio anterior */

  const prevAvg =
    d && d.previous.orders > 0 ? d.previous.revenue / d.previous.orders : 0;

  /* Mayor cantidad de productos vendidos */

  const maxQty = Math.max(
    0,
    ...(d?.topProducts.map((product) => product.quantity) ?? []),
  );

  return (
    <div className="kg-admin-dashboard space-y-5 sm:space-y-7">
      {/* =====================================
          ENCABEZADO
          ===================================== */}

      <header className="kg-header flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kg-eyebrow mb-2">{t("premium.administration")}</p>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t("admin.dash.title")}
          </h1>

          <p className="mt-2 text-sm text-muted">{t("admin.dash.subtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Estado de conexión */}

          <span
            role="status"
            className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-xs text-muted"
          >
            <span
              className={`size-2 rounded-full ${
                dash.isError
                  ? "bg-red-500"
                  : dash.isFetching
                    ? "bg-amber-500"
                    : dash.isSuccess
                      ? "bg-emerald-500"
                      : "bg-amber-500"
              }`}
            />

            {dash.isError
              ? t("ui.liveUnavailable")
              : dash.isFetching
                ? t("ui.liveLoading")
                : dash.isSuccess
                  ? t("admin.dash.subtitle")
                  : t("ui.liveLoading")}
          </span>

          {/* Actualización manual */}

          <button
            type="button"
            onClick={() => dash.refetch()}
            disabled={dash.isFetching}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-muted transition hover:bg-raised hover:text-ink disabled:opacity-50"
          >
            <Icon
              name="refresh"
              className={`size-4 ${dash.isFetching ? "animate-spin" : ""}`}
            />

            {t("waiter.refresh")}
          </button>
        </div>
      </header>

      {/* =====================================
          SELECTOR DE PERIODOS
          ===================================== */}

      <div className="flex flex-wrap items-center justify-end gap-2">
        <div
          role="group"
          aria-label={t("admin.dash.title")}
          className="inline-flex rounded-xl border border-line bg-surface p-1"
        >
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              aria-pressed={range === r}
              className={`min-h-10 whitespace-nowrap rounded-lg px-4 py-2 text-xs font-semibold transition sm:text-sm ${
                range === r
                  ? "bg-action text-on-action font-bold"
                  : "text-muted hover:bg-raised hover:text-ink"
              }`}
            >
              {t(`admin.dash.ranges.${r}`)}
            </button>
          ))}
        </div>
      </div>

      {/* =====================================
          ESTADOS DE CARGA Y ERROR
          ===================================== */}

      <StateBlock
        loading={dash.isLoading || dash.isPlaceholderData}
        error={dash.isError}
        onRetry={() => dash.refetch()}
      />

      {d && (
        <>
          {/* =================================
              INDICADORES PRINCIPALES
              ================================= */}

          <div className="grid grid-cols-1 gap-3 min-[380px]:grid-cols-2 xl:grid-cols-4">
            {/* Ventas */}

            <Kpi
              icon="receipt"
              tone="kg-gold"
              label={t("admin.dash.kpi.revenue")}
              value={formatMoney(d.revenue, lang)}
            >
              <Delta
                current={d.revenue}
                previous={d.previous.revenue}
                range={range}
              />
            </Kpi>

            {/* Pedidos pagados */}

            <Kpi
              icon="products"
              tone="kg-free"
              label={t("admin.dash.kpi.orders")}
              value={String(d.orders)}
            >
              <Delta
                current={d.orders}
                previous={d.previous.orders}
                range={range}
              />
            </Kpi>

            {/* Ticket promedio */}

            <Kpi
              icon="dashboard"
              tone="kg-preparing"
              label={t("admin.dash.kpi.avgTicket")}
              value={formatMoney(d.avgTicket, lang)}
            >
              <Delta current={d.avgTicket} previous={prevAvg} range={range} />
            </Kpi>

            {/* Productos vendidos */}

            <Kpi
              icon="coffee"
              tone="kg-ready"
              label={t("admin.dash.kpi.items")}
              value={String(d.itemsSold)}
            />
          </div>

          {/* =================================
              VENTAS POR DÍA
              ================================= */}

          {range !== "today" && (
            <Card title={t("admin.dash.byDay")}>
              <BarChart bars={dayBars} emptyText={t("admin.dash.noSales")} />
            </Card>
          )}

          {/* =================================
              VENTAS POR HORA
              ================================= */}

          <Card title={t("admin.dash.byHour")}>
            <BarChart bars={hourBars} emptyText={t("admin.dash.noSales")} />
          </Card>

          {/* =================================
              MÉTODOS DE PAGO Y PRODUCTOS
              ================================= */}

          <div className="grid min-w-0 gap-4 xl:grid-cols-2">
            {/* Métodos de pago */}

            <Card title={t("admin.dash.byMethod")}>
              {d.byMethod.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line px-4 py-10 text-center">
                  <Icon
                    name="receipt"
                    className="mx-auto mb-3 size-8 text-muted opacity-50"
                  />

                  <p className="text-sm text-muted">
                    {t("admin.dash.noSales")}
                  </p>
                </div>
              ) : (
                <ul className="space-y-3">
                  {d.byMethod.map((m) => {
                    const pct =
                      d.revenue > 0
                        ? Math.round((m.amount / d.revenue) * 100)
                        : 0;

                    return (
                      <li
                        key={m.method}
                        className="rounded-xl border border-line bg-raised/30 p-3 sm:p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              className={`kg-kpi-icon ${METHOD_TONE[m.method]}`}
                            >
                              {METHOD_ICON[m.method]}
                            </span>

                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-ink">
                                {t(`waiter.methods.${m.method}`)}
                              </p>

                              <p className="mt-1 text-xs text-muted">
                                {t("admin.dash.ordersCount", {
                                  count: m.count,
                                })}
                              </p>
                            </div>
                          </div>

                          <div className="ml-auto text-right">
                            <p className="text-sm font-bold tabular-nums text-ink">
                              {formatMoney(m.amount, lang)}
                            </p>

                            <p
                              className={`mt-1 text-xs font-semibold ${METHOD_TONE[m.method]} kg-state-text`}
                            >
                              {pct}%
                            </p>
                          </div>
                        </div>

                        {/* Barra de participación */}

                        <div className="mt-4 h-2 overflow-hidden rounded-full bg-overlay/10">
                          <div
                            className={`h-full rounded-full transition-all duration-500 ${METHOD_BAR[m.method]}`}
                            style={{
                              width: `${Math.min(100, Math.max(0, pct))}%`,
                            }}
                          />
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>

            {/* Productos más vendidos */}

            <Card title={t("admin.dash.topProducts")}>
              {d.topProducts.length === 0 ? (
                <div className="rounded-xl border border-dashed border-line px-4 py-10 text-center">
                  <Icon
                    name="coffee"
                    className="mx-auto mb-3 size-8 text-muted opacity-50"
                  />

                  <p className="text-sm text-muted">
                    {t("admin.dash.noSales")}
                  </p>
                </div>
              ) : (
                <ol className="space-y-3">
                  {d.topProducts.map((p, i) => (
                    <li
                      key={p.productId}
                      className="rounded-xl border border-line bg-raised/30 p-3 sm:p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          {/* Posición del producto */}

                          <span
                            className={`grid size-9 shrink-0 place-items-center rounded-xl text-sm font-bold tabular-nums ${
                              i === 0
                                ? "bg-action text-on-action"
                                : "border border-line bg-surface text-muted"
                            }`}
                          >
                            {String(i + 1).padStart(2, "0")}
                          </span>

                          <div className="min-w-0">
                            <p className="break-words text-sm font-semibold leading-relaxed text-ink">
                              {isEn ? p.nameEn : p.nameEs}
                            </p>

                            <p className="mt-1 text-xs text-muted">
                              {t("admin.dash.units", {
                                count: p.quantity,
                              })}
                            </p>
                          </div>
                        </div>

                        <span className="ml-auto shrink-0 text-sm font-semibold tabular-nums text-accent">
                          {formatMoney(p.revenue, lang)}
                        </span>
                      </div>

                      {/* Barra relativa a la cantidad vendida */}

                      <div className="mt-4 h-2 overflow-hidden rounded-full bg-overlay/10">
                        <div
                          className="kg-chart-bar h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${
                              maxQty > 0 ? (p.quantity / maxQty) * 100 : 0
                            }%`,
                          }}
                        />
                      </div>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          </div>
        </>
      )}

      {/* =====================================
          HISTORIAL DE VENTAS
          ===================================== */}

      <SalesHistory key={range} range={range} />
    </div>
  );
}
