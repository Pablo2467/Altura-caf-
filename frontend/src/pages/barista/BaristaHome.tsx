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

/* =========================================
   PROPIEDADES DE UNA COMANDA
   ========================================= */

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

  const cardClass = urgent ? "kg-urgent kg-play-card" : v.filledCard;

  return (
    <article
      aria-busy={processing}
      className={`${cardClass} min-w-0 rounded-2xl p-3 sm:p-4`}
    >
      {/* =================================
          CABECERA DE LA COMANDA
          ================================= */}

      <header className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <span className="kg-play-icon mb-3 size-10">
            <Icon
              name={
                urgent
                  ? "clock"
                  : (COLUMN_ICONS[order.status as Column] ?? "coffee")
              }
              className="size-5"
            />
          </span>

          <p className="kg-play-muted text-[10px] font-bold uppercase tracking-widest">
            {t("ui.tableLabel")}
          </p>

          <p className="kg-play-ink mt-1 text-4xl font-extrabold leading-none tracking-tight tabular-nums sm:text-5xl">
            {String(order.table.number).padStart(2, "0")}
          </p>

          <p className="kg-play-muted mt-2 break-words text-xs font-medium">
            {t("barista.waiter", {
              name: order.waiter.name,
            })}
          </p>
        </div>

        {/* Tiempo del pedido */}

        <div className="flex shrink-0 flex-col items-end gap-2">
          <span className="kg-play-badge inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm tabular-nums">
            <Icon name="clock" className="size-4" />

            {t("barista.min", {
              min,
            })}
          </span>

          {urgent && (
            <span className="kg-play-ink max-w-28 text-right text-[11px] font-bold">
              {t("premium.urgent")}
            </span>
          )}
        </div>
      </header>

      {/* =================================
          PRODUCTOS DEL PEDIDO
          ================================= */}

      <ul className="kg-play-divider mt-4 space-y-2 border-t pt-4">
        {order.items.map((item) => (
          <li
            key={item.id}
            className="kg-play-item flex items-start gap-3 rounded-xl p-3"
          >
            {/* Cantidad */}

            <span className="kg-play-icon min-h-10 min-w-10 px-2 text-sm font-extrabold tabular-nums">
              {item.quantity}×
            </span>

            {/* Información */}

            <div className="min-w-0 flex-1 self-center">
              <p className="kg-play-ink break-words text-sm font-bold leading-relaxed sm:text-base">
                {isEn ? item.product.nameEn : item.product.nameEs}
              </p>

              {item.notes && (
                <p className="kg-play-note mt-2 break-words rounded-lg px-2 py-1 text-xs font-semibold">
                  “{item.notes}”
                </p>
              )}
            </div>
          </li>
        ))}
      </ul>

      {/* =================================
          OBSERVACIONES GENERALES
          ================================= */}

      {order.notes && (
        <div className="kg-play-note mt-3 rounded-xl p-3 text-sm">
          <div className="mb-1 flex items-center gap-2 font-bold">
            <Icon name="receipt" className="size-4" />

            {t("barista.orderNote")}
          </div>

          <p className="break-words font-medium">{order.notes}</p>
        </div>
      )}

      {/* =================================
          ACCIONES OPERATIVAS
          ================================= */}

      {order.status === "PENDING" && (
        <button
          type="button"
          disabled={busy}
          onClick={() => onAdvance(order.id, "start")}
          className="kg-pending kg-play-action mt-4 min-h-12 w-full gap-2 rounded-xl px-3 py-3 text-sm sm:text-base"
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
          type="button"
          disabled={busy}
          onClick={() => onAdvance(order.id, "ready")}
          className="kg-free kg-play-action mt-4 min-h-12 w-full gap-2 rounded-xl px-3 py-3 text-sm sm:text-base"
        >
          <Icon
            name={processing ? "refresh" : "check"}
            className={`size-5 ${processing ? "animate-spin" : ""}`}
          />

          {processing ? t("premium.processing") : t("barista.markReady")}
        </button>
      )}

      {/* Pedido esperando entrega */}

      {order.status === "READY" && (
        <div className="kg-play-badge mt-4 flex min-h-12 items-center justify-center gap-2 rounded-xl p-3 text-center text-sm">
          <Icon name="bell" className="size-5 shrink-0" />

          {t("barista.waitingWaiter")}
        </div>
      )}
    </article>
  );
}

/* =========================================
   PANEL PRINCIPAL DEL BARISTA
   ========================================= */

export default function BaristaHome() {
  const { t, i18n } = useTranslation();

  const isEn = (i18n.resolvedLanguage ?? "es").startsWith("en");

  const user = useAuthStore((s) => s.user);

  const qc = useQueryClient();

  /* =================================
     CONSULTA DE PEDIDOS
     ================================= */

  const orders = useQuery({
    queryKey: ["barista-orders"],

    queryFn: () => apiGet<BaristaOrder[]>("/barista/orders"),

    refetchInterval: 4000,
  });

  /* =================================
     CAMBIO DE ESTADO
     ================================= */

  const advance = useMutation({
    mutationFn: ({ id, action }: { id: number; action: Action }) =>
      apiPatch(`/barista/orders/${id}/${action}`),

    onSettled: () =>
      qc.invalidateQueries({
        queryKey: ["barista-orders"],
      }),
  });

  /* =================================
     CLASIFICACIÓN DE PEDIDOS
     ================================= */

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
      {/* =================================
          ENCABEZADO
          ================================= */}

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

        {/* Conexión y actualización */}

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
            type="button"
            onClick={() => orders.refetch()}
            disabled={orders.isFetching}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-muted hover:bg-raised disabled:opacity-50"
          >
            <Icon
              name="refresh"
              className={`size-4 ${orders.isFetching ? "animate-spin" : ""}`}
            />

            {t("barista.refresh")}
          </button>
        </div>
      </header>

      {/* =================================
          INDICADORES DE PRODUCCIÓN
          ================================= */}

      <div className="grid grid-cols-3 gap-2 pb-1 sm:gap-4">
        {COLUMNS.map((col) => {
          const kind = visualOfOrder(col);

          return (
            <div
              key={col}
              className={`kg-play-kpi kg-${kind} min-w-0 rounded-xl p-3 sm:rounded-2xl sm:p-5`}
            >
              <span className="kg-play-icon size-9 sm:size-11">
                <Icon name={COLUMN_ICONS[col]} className="size-5" />
              </span>

              <p className="kg-play-ink mt-3 text-3xl font-extrabold leading-none tracking-tight tabular-nums sm:text-4xl">
                {orders.isSuccess ? byStatus(col).length : "–"}
              </p>

              <p className="kg-play-muted mt-2 break-words text-[11px] font-semibold sm:text-sm">
                {t(`barista.columns.${col}`)}
              </p>
            </div>
          );
        })}
      </div>

      {/* =================================
          ESTADOS DE CONSULTA
          ================================= */}

      <StateBlock
        loading={orders.isLoading}
        error={orders.isError}
        onRetry={() => orders.refetch()}
      />

      {/* Error al modificar un pedido */}

      {advance.isError && (
        <p
          role="alert"
          className="kg-urgent kg-play-card rounded-xl p-3 text-sm font-semibold"
        >
          {t("barista.actionError")}
        </p>
      )}

      {/* =================================
          TABLERO DE PRODUCCIÓN
          ================================= */}

      <div className="grid min-w-0 items-start gap-4 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const kind = visualOfOrder(col);

          const items = byStatus(col);

          return (
            <section
              key={col}
              className={`kg-play-column kg-${kind} min-w-0 space-y-4 rounded-2xl p-3 sm:p-4`}
            >
              {/* Encabezado de la columna */}

              <h2 className="kg-play-heading flex items-center justify-between gap-2 rounded-xl p-3">
                <span className="flex min-w-0 items-center gap-2 text-sm font-bold sm:text-base">
                  <Icon name={COLUMN_ICONS[col]} className="size-5 shrink-0" />

                  {t(`barista.columns.${col}`)}
                </span>

                <span className="rounded-lg border border-black/10 bg-white/50 px-2.5 py-1 text-sm font-extrabold tabular-nums">
                  {orders.isSuccess ? items.length : "–"}
                </span>
              </h2>

              {/* Columna vacía */}

              {orders.isSuccess && items.length === 0 && (
                <div className="flex min-h-36 flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-line bg-surface/60 text-muted">
                  <Icon
                    name={COLUMN_ICONS[col]}
                    className="size-8 opacity-40"
                  />

                  <p className="text-sm font-medium">{t("barista.empty")}</p>
                </div>
              )}

              {/* Comandas */}

              <div className="space-y-4 pb-1">
                {items.map((order) => (
                  <OrderCard
                    key={order.id}
                    order={order}
                    isEn={isEn}
                    busy={advance.isPending}
                    processing={
                      advance.isPending && advance.variables?.id === order.id
                    }
                    onAdvance={(id, action) =>
                      advance.mutate({
                        id,
                        action,
                      })
                    }
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}
