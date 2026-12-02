import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError, apiGet, apiPost } from "../../services/api";

import { useAuthStore } from "../../stores/authStore";

import { useQrText } from "../../i18n/qrTranslations";

import { permanentQrUrl, formatQrDate } from "../../utils/qr";

import type { QrTable, PermanentQrResponse } from "../../types/qr";

import Icon from "../../components/Icon";

import TableQrModal from "../../components/TableQrModal";

const STATUS_STYLE = {
  AVAILABLE: "bg-green-700 text-white",
  OCCUPIED: "bg-blue-600 text-white",
  CLEANING: "bg-amber-700 text-white",
} as const;

type QrAction = "generate" | "regenerate";

export default function AdminQr() {
  const { s, lang } = useQrText();

  const qc = useQueryClient();

  const user = useAuthStore((state) => state.user);

  const [search, setSearch] = useState("");

  const [filter, setFilter] = useState<"all" | "generated" | "missing">("all");

  const [viewing, setViewing] = useState<number | null>(null);

  const [confirming, setConfirming] = useState<number | null>(null);

  const [error, setError] = useState("");

  const queryKey = ["qr-tables", user?.id, user?.branchId];

  const tables = useQuery({
    queryKey,

    queryFn: () => apiGet<QrTable[]>("/qr/tables"),

    enabled: !!user?.branchId,

    refetchInterval: 5000,
  });

  const action = useMutation({
    mutationFn: ({
      tableId,
      operation,
    }: {
      tableId: number;
      operation: QrAction;
    }) =>
      apiPost<PermanentQrResponse>(`/qr/tables/${tableId}/${operation}`, {}),

    onMutate: () => {
      setError("");
    },

    onSuccess: async (result) => {
      setConfirming(null);

      await Promise.all([
        qc.invalidateQueries({
          queryKey: ["qr-tables"],
        }),

        qc.invalidateQueries({
          queryKey: ["qr-table"],
        }),
      ]);

      setViewing(result.tableId);
    },

    onError: (err) => {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setError(s.conflict);
          return;
        }

        if (err.status === 403 || err.status === 404) {
          setError(s.unauthorized);
          return;
        }

        if (err.status === 0) {
          setError(s.network);
          return;
        }
      }

      setError(s.error);
    },
  });

  const list = tables.data ?? [];

  const generated = list.filter((table) => !!table.qrToken).length;

  const sessions = list.filter((table) => table.sessionActive).length;

  const visible = list.filter((table) => {
    const matchesSearch =
      String(table.number).includes(search.trim()) ||
      String(table.number).padStart(2, "0").includes(search.trim());

    const matchesFilter =
      filter === "all" ||
      (filter === "generated" && !!table.qrToken) ||
      (filter === "missing" && !table.qrToken);

    return matchesSearch && matchesFilter;
  });

  const selected = list.find((table) => table.id === viewing);

  const stats = [
    {
      label: s.totalTables,
      value: list.length,
      color: "bg-blue-600",
    },
    {
      label: s.generatedCount,
      value: generated,
      color: "bg-green-700",
    },
    {
      label: s.activeSessions,
      value: sessions,
      color: "bg-violet-700",
    },
  ];

  if (!user?.branchId) {
    return (
      <p className="rounded-xl border border-line bg-surface p-5 text-muted">
        {s.branchScope}
      </p>
    );
  }

  if (tables.isPending) {
    return (
      <p className="rounded-xl border border-line bg-surface p-6 text-muted">
        {s.loading}
      </p>
    );
  }

  if (tables.isError) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-6">
        <p className="text-tone-red">{s.error}</p>

        <button
          type="button"
          onClick={() => void tables.refetch()}
          className="mt-4 rounded-xl bg-action px-4 py-2 font-semibold text-on-action"
        >
          {s.retry}
        </button>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-accent">
            {s.management}
          </p>

          <h1 className="mt-1 text-3xl font-bold tracking-tight">{s.title}</h1>

          <p className="mt-2 text-sm text-muted">{s.description}</p>
        </div>

        <button
          type="button"
          disabled={tables.isFetching}
          onClick={() => void tables.refetch()}
          className="flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold disabled:opacity-50"
        >
          <Icon name="refresh" />
          {s.refresh}
        </button>
      </header>

      <section className="rounded-2xl border border-line bg-surface p-4">
        <div className="flex items-center gap-3">
          <Icon name="pin" className="size-6 text-accent" />

          <div>
            <p className="text-xs text-muted">{s.currentBranch}</p>

            <p className="font-bold">
              {list[0]?.branchName ?? user.branchName ?? "—"}
            </p>
          </div>
        </div>

        <p className="mt-3 text-xs text-muted">{s.branchScope}</p>
      </section>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {stats.map((stat) => (
          <article
            key={stat.label}
            className={`rounded-2xl p-4 text-white shadow-sm ${stat.color}`}
          >
            <Icon name="table" className="mb-3 size-6" />

            <p className="text-3xl font-black tabular-nums">{stat.value}</p>

            <p className="mt-1 text-xs font-semibold sm:text-sm">
              {stat.label}
            </p>
          </article>
        ))}
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-surface p-4">
        <label className="flex items-center gap-3 rounded-xl border border-line bg-canvas p-3">
          <Icon name="search" className="size-5 text-muted" />

          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label={s.search}
            placeholder={s.search}
            className="w-full min-w-0 bg-transparent text-sm outline-none"
          />
        </label>

        <div className="flex flex-wrap gap-2">
          {(
            [
              ["all", s.all],
              ["generated", s.generated],
              ["missing", s.notGenerated],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
              className={`min-h-10 rounded-xl border px-4 text-xs font-bold sm:text-sm ${
                filter === value
                  ? "border-accent bg-action text-on-action"
                  : "border-line bg-canvas text-muted"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-500/10 p-3 text-sm text-tone-red"
        >
          {error}
        </p>
      )}

      {visible.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center text-muted">
          {list.length === 0 ? s.noTables : s.noResults}
        </div>
      )}

      <section className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
        {visible.map((table) => {
          const number = String(table.number).padStart(2, "0");

          const status =
            table.status === "AVAILABLE"
              ? s.available
              : table.status === "CLEANING"
                ? s.cleaning
                : s.occupied;

          return (
            <article
              key={table.id}
              className="min-w-0 space-y-4 rounded-2xl border border-line bg-surface p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex size-11 items-center justify-center rounded-xl bg-raised">
                  <Icon name="table" className="size-6 text-accent" />
                </div>

                <span
                  className={`rounded-lg px-2 py-1 text-xs font-bold ${STATUS_STYLE[table.status]}`}
                >
                  {status}
                </span>
              </div>

              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-muted">
                  {s.table}
                </p>

                <p className="text-4xl font-black">{number}</p>
              </div>

              <div className="space-y-2 rounded-xl bg-canvas p-3">
                <p
                  className={`text-xs font-semibold ${
                    table.qrToken ? "text-tone-green" : "text-muted"
                  }`}
                >
                  {table.qrToken ? s.generated : s.notGenerated}
                </p>

                <p
                  className={`text-xs font-semibold ${
                    table.sessionActive ? "text-tone-blue" : "text-muted"
                  }`}
                >
                  {table.sessionActive ? s.active : s.inactive}
                </p>

                {table.sessionActive && table.expiresAt && (
                  <p className="text-xs text-muted">
                    {s.expires}: {formatQrDate(table.expiresAt, lang)}
                  </p>
                )}

                {table.orderConflict && (
                  <p className="text-xs text-tone-red">{s.orderConflict}</p>
                )}
              </div>

              {table.qrToken ? (
                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={action.isPending}
                    onClick={() => setViewing(table.id)}
                    className="min-h-11 w-full rounded-xl bg-green-700 text-sm font-bold text-white hover:brightness-110 disabled:opacity-50"
                  >
                    {s.view}
                  </button>

                  {confirming === table.id ? (
                    <div className="space-y-3 rounded-xl bg-red-500/10 p-3">
                      <p className="text-xs leading-relaxed text-tone-red">
                        {s.regenerateWarning}
                      </p>

                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={action.isPending}
                          onClick={() => setConfirming(null)}
                          className="flex-1 rounded-lg border border-line px-3 py-2 text-xs font-bold"
                        >
                          {s.cancel}
                        </button>

                        <button
                          type="button"
                          disabled={
                            action.isPending || table.status !== "AVAILABLE"
                          }
                          onClick={() =>
                            action.mutate({
                              tableId: table.id,
                              operation: "regenerate",
                            })
                          }
                          className="flex-1 rounded-lg bg-red-700 px-3 py-2 text-xs font-bold text-white disabled:opacity-40"
                        >
                          {action.isPending ? s.processing : s.confirm}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={
                        action.isPending || table.status !== "AVAILABLE"
                      }
                      title={
                        table.status !== "AVAILABLE"
                          ? s.regenerateBlocked
                          : undefined
                      }
                      onClick={() => setConfirming(table.id)}
                      className="min-h-10 w-full rounded-xl border border-line text-xs font-semibold text-muted hover:bg-raised disabled:opacity-40"
                    >
                      {s.regenerate}
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  disabled={action.isPending}
                  onClick={() =>
                    action.mutate({
                      tableId: table.id,
                      operation: "generate",
                    })
                  }
                  className="min-h-11 w-full rounded-xl bg-action text-sm font-bold text-on-action hover:brightness-110 disabled:opacity-50"
                >
                  {action.isPending && action.variables?.tableId === table.id
                    ? s.processing
                    : s.generate}
                </button>
              )}
            </article>
          );
        })}
      </section>

      {selected?.qrToken && (
        <TableQrModal
          key={selected.qrToken}
          url={permanentQrUrl(selected.qrToken)}
          branchName={selected.branchName}
          tableNumber={selected.number}
          onClose={() => setViewing(null)}
        />
      )}
    </div>
  );
}
