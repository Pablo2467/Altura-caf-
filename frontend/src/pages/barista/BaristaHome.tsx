import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiGet, apiPatch } from "../../services/api";
import { useAuthStore } from "../../stores/authStore";
import type { BaristaOrder, OrderStatus } from "../../types";
import { minutesSince } from "../../utils/format";
import { TABLE_VISUALS, visualOfOrder } from "../../utils/tableStatus";
import StateBlock from "../../components/StateBlock";
import Icon from "../../components/Icon";

type Column = Extract<OrderStatus, "PENDING" | "PREPARING" | "READY">;
type Action = "start" | "ready";

const COLUMNS: Column[] = ["PENDING", "PREPARING", "READY"];
const URGENT_MINUTES = 5; // un pedido esperando más de esto se marca en rojo

interface CardProps {
  order: BaristaOrder;
  isEn: boolean;
  busy: boolean;
  onAdvance: (id: number, action: Action) => void;
}

function OrderCard({ order, isEn, busy, onAdvance }: CardProps) {
  const { t } = useTranslation();
  const v = TABLE_VISUALS[visualOfOrder(order.status)];
  const min = minutesSince(order.updatedAt);
  const urgent = order.status === "PENDING" && min >= URGENT_MINUTES;

  return (
    <article
      className={`rounded-xl border p-4 ${
        urgent
          ? "border-red-500 bg-red-500/5"
          : v.card.split(" hover:")[0]
      }`}
    >
      <header className="flex items-start justify-between gap-2">
        <div>
          <p className={`text-2xl font-semibold leading-tight tabular-nums ${v.number}`}>
            {t("barista.table", {
              number: String(order.table.number).padStart(2, "0"),
            })}
          </p>
          <p className="mt-1 text-xs text-muted">
            {t("barista.waiter", { name: order.waiter.name })}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-bold ${
            urgent ? "bg-red-500/15 text-tone-red" : v.badge
          }`}
        >
          {t("barista.min", { min })}
        </span>
      </header>

      <ul className="mt-3 space-y-2">
        {order.items.map((item) => (
          <li
            key={item.id}
            className="flex gap-3 rounded-xl bg-overlay/5 px-3 py-2"
          >
            <span className="text-xl font-semibold text-accent">
              {item.quantity}×
            </span>
            <div className="min-w-0">
              <p className="font-semibold text-ink">
                {isEn ? item.product.nameEn : item.product.nameEs}
              </p>
              {item.notes && (
                <p className="text-sm italic text-tone-amber">“{item.notes}”</p>
              )}
            </div>
          </li>
        ))}
      </ul>

      {order.notes && (
        <p className="mt-3 rounded-xl bg-amber-500/10 px-3 py-2 text-sm text-tone-amber">
          <span className="font-semibold">{t("barista.orderNote")}:</span>{" "}
          {order.notes}
        </p>
      )}

      {order.status === "PENDING" && (
        <button
          disabled={busy}
          onClick={() => onAdvance(order.id, "start")}
          className="mt-4 w-full rounded-xl min-h-12 bg-action py-3 font-semibold text-on-action transition hover:brightness-110 active:scale-[0.98] disabled:opacity-50"
        >
          {t("barista.start")}
        </button>
      )}
      {order.status === "PREPARING" && (
        <button
          disabled={busy}
          onClick={() => onAdvance(order.id, "ready")}
          className="mt-4 w-full rounded-xl min-h-12 bg-emerald-700 py-3 font-semibold text-white transition hover:bg-emerald-800 active:scale-[0.98] disabled:opacity-50"
        >
          {t("barista.markReady")}
        </button>
      )}
      {order.status === "READY" && (
        <p className="mt-4 rounded-xl bg-fuchsia-500/15 py-2 text-center text-sm font-semibold text-tone-purple">
          {t("barista.waitingWaiter")}
        </p>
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
    onSettled: () => qc.invalidateQueries({ queryKey: ["barista-orders"] }),
  });

  const list = orders.data ?? [];
  const byStatus = (s: Column) => list.filter((o) => o.status === s);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{t("barista.title")}</h1>
          <p className="text-muted">
            {t("barista.hello", { name: user?.name })} · {t("barista.subtitle")}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${orders.isSuccess ? "bg-emerald-500" : "bg-amber-500"}`} />
            {orders.isError ? t("ui.liveUnavailable") : orders.isSuccess ? t("barista.live") : t("ui.liveLoading")}
          </span>
          <button
            onClick={() => orders.refetch()}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 font-medium text-muted hover:bg-raised"
          >
            <Icon name="refresh" className="size-4"/> {t("barista.refresh")}
          </button>
        </div>
      </div>

      <StateBlock
        loading={orders.isLoading}
        error={orders.isError}
        onRetry={() => orders.refetch()}
      />
      {advance.isError && (
        <p className="text-tone-red">{t("barista.actionError")}</p>
      )}

      <div className="grid min-w-0 gap-4 lg:grid-cols-3">
        {COLUMNS.map((col) => {
          const v = TABLE_VISUALS[visualOfOrder(col)];
          const items = byStatus(col);
          return (
            <section key={col} className="min-w-0 space-y-3 rounded-2xl border border-line bg-raised/50 p-3">
              <h2
                className={`flex items-center justify-between rounded-xl px-3 py-3 font-semibold ${v.badge}`}
              >
                <span>
                  {t(`barista.columns.${col}`)}
                </span>
                <span className="rounded-full bg-overlay/10 px-2.5 text-sm">
                  {orders.isSuccess ? items.length : '–'}
                </span>
              </h2>

              {orders.isSuccess && items.length === 0 && (
                <p className="rounded-xl border border-dashed border-line py-8 text-center text-sm text-muted">
                  {t("barista.empty")}
                </p>
              )}

              {items.map((o) => (
                <OrderCard
                  key={o.id}
                  order={o}
                  isEn={isEn}
                  busy={advance.isPending && advance.variables?.id === o.id}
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
