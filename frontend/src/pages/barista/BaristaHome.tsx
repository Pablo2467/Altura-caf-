import { useEffect, useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError, apiGet, apiPatch } from "../../services/api";

import { useAuthStore } from "../../stores/authStore";

import { useProductionText } from "../../i18n/productionTranslations";

import type {
  ProductionBoard,
  ProductionItem,
  ProductionOrder,
  ProductionStation,
  ProductionStatus,
} from "../../types/production";

import LegacyBaristaHome from "./LegacyBaristaHome";

const STATUSES: ProductionStatus[] = ["PENDING", "PREPARING", "READY"];

const COLORS: Record<ProductionStatus, string> = {
  PENDING: "bg-amber-400 text-amber-950",
  PREPARING: "bg-blue-600 text-white",
  READY: "bg-violet-700 text-white",
};

function elapsed(from: string, now: number): number {
  return Math.max(0, Math.floor((now - new Date(from).getTime()) / 1000));
}

function duration(seconds: number): string {
  return `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function ProductionCard({
  order,
  item,
  station,
  now,
  busy,
  onAction,
}: {
  order: ProductionOrder;
  item: ProductionItem;
  station?: ProductionStation;
  now: number;
  busy: boolean;

  onAction: (id: number, action: "start" | "ready") => void;
}) {
  const { s, english } = useProductionText();

  const status = item.productionStatus;

  const age = elapsed(
    item.queuedAt,
    item.readyAt ? new Date(item.readyAt).getTime() : now,
  );

  const late = status !== "READY" && age >= item.targetMinutes * 60;

  const color = late ? "bg-red-700 text-white" : COLORS[status];

  const percent =
    order.totalLines > 0
      ? Math.round((order.readyLines / order.totalLines) * 100)
      : 0;

  return (
    <article className={`space-y-4 rounded-2xl p-4 shadow-sm ${color}`}>
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wide opacity-90">
            {station ? (english ? station.nameEn : station.nameEs) : s.stations}
          </p>

          <p className="mt-2 text-3xl font-black leading-none">
            {s.table} {String(order.table.number).padStart(2, "0")}
          </p>

          <p className="mt-1 text-xs opacity-80">
            {s.order} #{order.id}
          </p>
        </div>

        <span className="rounded-lg bg-black/15 px-3 py-2 text-sm font-bold tabular-nums">
          {duration(age)}
        </span>
      </header>

      <div className="rounded-xl bg-black/15 p-3">
        <p className="break-words text-xl font-black">
          {item.quantity} ×{" "}
          {english ? item.product.nameEn : item.product.nameEs}
        </p>

        {item.notes && (
          <p className="mt-2 break-words text-sm">
            {s.notes}: {item.notes}
          </p>
        )}
      </div>

      {order.notes && (
        <p className="break-words text-xs">
          {s.notes} · {order.notes}
        </p>
      )}

      {late && (
        <p
          role="status"
          className="rounded-lg bg-black/20 p-2 text-xs font-bold"
        >
          {s.late}
        </p>
      )}

      <p className="text-xs font-medium">
        {s.target}: {item.targetMinutes} min
      </p>

      <div>
        <div className="mb-2 flex justify-between gap-2 text-xs">
          <span>{s.progress}</span>

          <span className="font-bold">
            {order.readyLines}/{order.totalLines}
          </span>
        </div>

        <div className="h-2 overflow-hidden rounded-full bg-black/20">
          <div
            className="h-full rounded-full bg-current transition-all"
            style={{
              width: `${percent}%`,
            }}
          />
        </div>
      </div>

      {status !== "READY" ? (
        <button
          type="button"
          disabled={busy}
          onClick={() =>
            onAction(item.id, status === "PENDING" ? "start" : "ready")
          }
          className="min-h-12 w-full rounded-xl bg-white px-3 py-3 text-sm font-black text-slate-900 hover:bg-slate-100 disabled:opacity-50"
        >
          {busy ? s.processing : status === "PENDING" ? s.start : s.finish}
        </button>
      ) : (
        <p className="rounded-xl bg-black/15 p-3 text-center text-sm font-bold">
          {s.completed}
        </p>
      )}
    </article>
  );
}

export default function BaristaHome() {
  const { s, english } = useProductionText();

  const qc = useQueryClient();

  const user = useAuthStore((state) => state.user);

  const [stationId, setStationId] = useState<number | "all">("all");

  const [now, setNow] = useState(() => Date.now());

  const [showLegacy, setShowLegacy] = useState(false);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);

    return () => window.clearInterval(timer);
  }, []);

  const board = useQuery({
    queryKey: ["production-board", user?.id, user?.branchId],

    queryFn: () => apiGet<ProductionBoard>("/production/board"),

    enabled: !!user?.branchId,
    refetchInterval: 4000,
  });

  const advance = useMutation({
    mutationFn: ({ id, action }: { id: number; action: "start" | "ready" }) =>
      apiPatch<unknown>(`/production/items/${id}/${action}`),

    onSettled: async () => {
      await qc.invalidateQueries({
        queryKey: ["production-board"],
      });

      await qc.invalidateQueries({
        queryKey: ["barista-orders"],
      });
    },
  });

  if (!user?.branchId) {
    return (
      <p className="rounded-xl bg-surface p-5 text-muted">{s.unauthorized}</p>
    );
  }

  if (board.isPending) {
    return <p className="rounded-xl bg-surface p-5 text-muted">{s.loading}</p>;
  }

  if (board.isError) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-5">
        <p className="text-tone-red">{s.error}</p>

        <button
          type="button"
          onClick={() => void board.refetch()}
          className="mt-3 rounded-xl bg-action px-4 py-2 font-bold text-on-action"
        >
          {s.retry}
        </button>
      </div>
    );
  }

  const data = board.data;

  // Las sedes que todavia no activaron
  // las estaciones mantienen su interfaz.

  if (!data.branch.productionEnabled) {
    return <LegacyBaristaHome />;
  }

  const stationMap = new Map(
    data.stations.map((station) => [station.id, station]),
  );

  const effectiveStation =
    stationId === "all" || stationMap.has(stationId) ? stationId : "all";

  const lines = data.orders
    .flatMap((order) =>
      order.items.map((item) => ({
        order,
        item,
      })),
    )
    .filter(
      ({ item }) =>
        effectiveStation === "all" || item.stationId === effectiveStation,
    )
    .sort(
      (a, b) =>
        new Date(a.item.queuedAt).getTime() -
        new Date(b.item.queuedAt).getTime(),
    );

  const groups = STATUSES.map((status) => ({
    status,
    lines: lines.filter(({ item }) => item.productionStatus === status),
  }));

  const late = lines.filter(
    ({ item }) =>
      item.productionStatus !== "READY" &&
      elapsed(item.queuedAt, now) >= item.targetMinutes * 60,
  ).length;

  const error =
    advance.error instanceof ApiError && !english
      ? advance.error.message
      : s.conflict;

  return (
    <div className="min-w-0 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-accent">
            Kodelia Production
          </p>

          <h1 className="mt-1 text-3xl font-black tracking-tight">{s.board}</h1>

          <p className="mt-2 text-sm text-muted">
            {data.branch.name} · {s.boardDescription}
          </p>
        </div>

        <button
          type="button"
          onClick={() => void board.refetch()}
          className="min-h-11 rounded-xl border border-line bg-surface px-4 font-semibold"
        >
          {s.refresh}
        </button>
      </header>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          aria-pressed={effectiveStation === "all"}
          onClick={() => setStationId("all")}
          className={`rounded-xl px-4 py-3 text-sm font-bold ${
            effectiveStation === "all"
              ? "bg-action text-on-action"
              : "border border-line bg-surface text-muted"
          }`}
        >
          {s.all}
        </button>

        {data.stations.map((station) => (
          <button
            key={station.id}
            type="button"
            aria-pressed={effectiveStation === station.id}
            onClick={() => setStationId(station.id)}
            className={`rounded-xl px-4 py-3 text-sm font-bold ${
              effectiveStation === station.id
                ? "bg-action text-on-action"
                : "border border-line bg-surface text-muted"
            }`}
          >
            {english ? station.nameEn : station.nameEs}
          </button>
        ))}
      </div>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {groups.map((group) => (
          <article
            key={group.status}
            className={`rounded-2xl p-4 ${COLORS[group.status]}`}
          >
            <p className="text-3xl font-black">{group.lines.length}</p>

            <p className="mt-2 text-sm font-semibold">
              {s.status[group.status]}
            </p>
          </article>
        ))}

        <article className="rounded-2xl bg-red-700 p-4 text-white">
          <p className="text-3xl font-black">{late}</p>

          <p className="mt-2 text-sm font-semibold">{s.late}</p>
        </article>
      </section>

      {advance.isError && (
        <p
          role="alert"
          className="rounded-xl bg-red-500/10 p-3 text-sm text-tone-red"
        >
          {error}
        </p>
      )}

      <section className="grid items-start gap-4 xl:grid-cols-3">
        {groups.map((group) => (
          <section key={group.status} className="min-w-0 space-y-3">
            <header className="flex items-center justify-between rounded-xl border border-line bg-surface p-3">
              <h2 className="font-bold">{s.status[group.status]}</h2>

              <span className="rounded-lg bg-raised px-2 py-1 text-xs font-bold">
                {group.lines.length}
              </span>
            </header>

            {group.lines.length === 0 && (
              <p className="rounded-xl border border-dashed border-line p-6 text-center text-sm text-muted">
                {s.empty}
              </p>
            )}

            {group.lines.map(({ order, item }) => (
              <ProductionCard
                key={item.id}
                order={order}
                item={item}
                station={stationMap.get(item.stationId)}
                now={now}
                busy={advance.isPending}
                onAction={(id, action) =>
                  advance.mutate({
                    id,
                    action,
                  })
                }
              />
            ))}
          </section>
        ))}
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-surface p-4">
        <button
          type="button"
          aria-expanded={showLegacy}
          onClick={() => setShowLegacy((value) => !value)}
          className="w-full text-left font-bold"
        >
          {showLegacy ? "−" : "+"} {s.legacy}
        </button>

        <p className="text-xs text-muted">{s.legacyHint}</p>

        {showLegacy && <LegacyBaristaHome />}
      </section>
    </div>
  );
}
