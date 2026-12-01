import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useTranslation } from "react-i18next";

import { apiGet, apiPatch } from "../../services/api";

import { useAuthStore } from "../../stores/authStore";

import type { BaristaOrder, OrderStatus } from "../../types";

import { minutesSince } from "../../utils/format";

import { TABLE_VISUALS, visualOfOrder } from "../../utils/tableStatus";

import StateBlock from "../../components/StateBlock";
import Icon from "../../components/Icon";

import type { IconName } from "../../components/Icon";

type Column = Extract<OrderStatus, "PENDING" | "PREPARING" | "READY">;

type Action = "start" | "ready";

const COLUMNS: Column[] = ["PENDING", "PREPARING", "READY"];

const URGENT_MINUTES = 5;

const COLUMN_ICONS: Record<Column, IconName> = {
  PENDING: "clock",
  PREPARING: "coffee",
  READY: "check",
};

interface CardProps {
  order: BaristaOrder;
  isEn: boolean;
  busy: boolean;
  processing: boolean;

  onAdvance: (id: number, action: Action) => void;
}

function OrderCard({ order, isEn, busy, processing, onAdvance }: CardProps) {
  const { t } = useTranslation();

  const kind = visualOfOrder(order.status);
  const v = TABLE_VISUALS[kind];

  const min = minutesSince(order.updatedAt);

  const urgent = order.status === "PENDING" && min >= URGENT_MINUTES;

  const cardClass = urgent ? "kg-urgent kg-state-card" : v.card;

  return (
    <article className={`rounded-2xl p-4 ${cardClass}`}>
      {/* Cabecera de la comanda */}

      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-semibold uppercase tracking-widest text-muted">
            {t("ui.tableLabel")}
          </p>

          <p className="mt-1 text-4xl font-bold leading-none tracking-tight tabular-nums">
            {String(order.table.number).padStart(2, "0")}
          </p>

          <p className="mt-2 text-xs text-muted">
            {t("barista.waiter", {
              name: order.waiter.name,
            })}
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold tabular-nums ${
              urgent ? "kg-urgent kg-state-badge" : v.badge
            }`}
          >
            <Icon name="clock" className="size-3.5" />

            {t("barista.min", { min })}
          </span>

          {urgent && (
            <span className="max-w-24 text-right text-[10px] font-semibold text-tone-red">
              {t("premium.urgent")}
            </span>
          )}
        </div>
      </header>

      {/* Productos */}

      <ul className="mt-4 space-y-2 border-t border-line pt-4">
        {order.items.map((item) => (
          <li
            key={item.id}
            className="flex items-start gap-3 rounded-xl border border-line bg-surface/70 p-3"
          >
            <span className="kg-kpi-icon min-w-9 font-bold tabular-nums">
              {item.quantity}×
            </span>

            <div className="min-w-0 flex-1">
              <p className="break-words text-sm font-semibold leading-relaxed text-ink sm:text-base">
                {isEn ? item.product.nameEn : item.product.nameEs}
              </p>

              {item.notes && (
                <p className="mt-1 break-words text-sm font-medium text-tone-amber">
                  “{item.notes}”
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      {/* Observaciones generales */}

      {order.notes && (
        <div className="mt-3 rounded-xl border border-amber-500/20 bg-amber-500/10 p-3 text-sm text-tone-amber">
          <p className="mb-1 font-semibold">{t("barista.orderNote")}</p>

          <p className="break-words">{order.notes}</p>
        </div>
      )}

      {/* Acciones operativas */}

      {order.status === "PENDING" && (
        <button
          disabled={busy}
          onClick={() => onAdvance(order.id, "start")}
          className="kg-primary mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold"
        >
          <Icon
            name={processing ? "refresh" : "coffee"}
            className={`size-5 ${processing ? "animate-spin" : ""}`}
          />

          {processing ? t("premium.processing") : t("barista.start")}
        </button>
      )}

      {order.status === "PREPARING" && (
        <button
          disabled={busy}
          onClick={() => onAdvance(order.id, "ready")}
          className="mt-4 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-emerald-700 px-3 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-50"
        >
          <Icon
            name={processing ? "refresh" : "check"}
            className={`size-5 ${processing ? "animate-spin" : ""}`}
          />

          {processing ? t("premium.processing") : t("barista.markReady")}
        </button>
      )}

      {order.status === "READY" && (
        <div className="kg-ready kg-state-badge mt-4 flex items-center justify-center gap-2 rounded-xl p-3 text-center text-sm font-semibold">
          <Icon name="bell" className="size-4" />

          {t("barista.waitingWaiter")}
        </div>
      )}
    </article>
  );
}

export default function BaristaHome() {
  const { t, i18n } = useTranslation();

  const isEn = i18n.resolvedLanguage === "en";

  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();

  const orders = useQuery({
    queryKey: ["barista-orders"],

    queryFn: () => apiGet<BaristaOrder[]>("/barista/orders"),

    refetchInterval: 4000,
  });

  const advance = useMutation({
    mutationFn: ({ id, action }: { id: number; action: Action }) =>
      apiPatch(`/barista/orders/${id}/${action}`),

    onSettled: () =>
      qc.invalidateQueries({
        queryKey: ["barista-orders"],
      }),
  });

  const list = orders.data ?? [];

  const byStatus = (status: Column) =>
    list
      .filter((order) => order.status === status)
      .sort(
        (a, b) =>
          new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime(),
      );

  return (
    <div className="space-y-5 sm:space-y-7">
      {/* Encabezado */}

      <header className="kg-header flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kg-eyebrow mb-2">{t("premium.production")}</p>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t("barista.title")}
          </h1>

          <p className="mt-2 text-sm text-muted">
            {t("barista.hello", {
              name: user?.name,
            })}{" "}
            · {t("barista.subtitle")}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            role="status"
            className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-2 text-xs text-muted"
          >
            <span
              className={`size-2 rounded-full ${
                orders.isError
                  ? "bg-red-500"
                  : orders.isSuccess
                    ? "bg-emerald-500"
                    : "bg-amber-500"
              }`}
            />

            {orders.isError
              ? t("ui.liveUnavailable")
              : orders.isSuccess
                ? t("barista.live")
                : t("ui.liveLoading")}
          </span>

          <button
            onClick={() => orders.refetch()}
            disabled={orders.isFetching}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-muted hover:bg-raised disabled:opacity-50"
          >
            <Icon
              name="refresh"
              className={`size-4 ${orders.isFetching ? "animate-spin" : ""}`}
            />

            {t("barista.refresh")}
          </button>
        </div>
      </header>

      {/* Indicadores de producción */}

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        {COLUMNS.map((col) => {
          const kind = visualOfOrder(col);

          return (
            <div
              key={col}
              className={`kg-kpi kg-${kind} min-w-0 rounded-xl p-3 sm:rounded-2xl sm:p-5`}
            >
              <span className="kg-kpi-icon">
                <Icon name={COLUMN_ICONS[col]} className="size-5" />
              </span>

              <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums">
                {orders.isSuccess ? byStatus(col).length : "–"}
              </p>

              <p className="mt-1 break-words text-xs font-medium text-muted">
                {t(`barista.columns.${col}`)}
              </p>
            </div>
          );
        })}
      </div>

      {/* Estados de conexión */}

      <StateBlock
        loading={orders.isLoading}
        error={orders.isError}
        onRetry={() => orders.refetch()}
      />

      {advance.isError && (
        <p
          role="alert"
          className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-tone-red"
        >
          {t("barista.actionError")}
        </p>
      )}

      {/* Tablero de producción */}

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const kind = visualOfOrder(col);
          const items = byStatus(col);

          return (
            <section
              key={col}
              className={`kg-kitchen-column kg-${kind} min-w-0 space-y-4 rounded-2xl p-3 sm:p-4`}
            >
              <h2 className="kg-column-header flex items-center justify-between gap-2 rounded-xl p-3">
                <span className="flex min-w-0 items-center gap-2 text-sm font-semibold">
                  <Icon name={COLUMN_ICONS[col]} className="size-5 shrink-0" />

                  {t(`barista.columns.${col}`)}
                </span>

                <span className="kg-state-badge rounded-lg px-2 py-1 text-xs font-bold tabular-nums">
                  {orders.isSuccess ? items.length : "–"}
                </span>
              </h2>

              {orders.isSuccess && items.length === 0 && (
                <div className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-line text-muted">
                  <Icon
                    name={COLUMN_ICONS[col]}
                    className="size-8 opacity-40"
                  />

                  <p className="text-sm">{t("barista.empty")}</p>
                </div>
              )}

              {items.map((order) => (
                <OrderCard
                  key={order.id}
                  order={order}
                  isEn={isEn}
                  busy={advance.isPending}
                  processing={
                    advance.isPending && advance.variables?.id === order.id
                  }
                  onAdvance={(id, action) => advance.mutate({ id, action })}
                />
              ))}
            </section>
          );
        })}
      </div>
    </div>
  );
}
