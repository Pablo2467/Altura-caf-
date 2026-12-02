import { useState } from "react";

import { useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError, apiGet, apiPost } from "../../services/api";

import { useAuthStore } from "../../stores/authStore";

import { useQrText } from "../../i18n/qrTranslations";

import { formatQrDate, sessionQrUrl } from "../../utils/qr";

import type { QrTable, TableSessionResponse } from "../../types/qr";

import Icon from "../../components/Icon";

import TableQrModal from "../../components/TableQrModal";

interface Props {
  tableId: number;
  orderId: number;
}

type ConfirmAction = "renew" | "close" | null;

export default function CustomerSessionPanel({ tableId, orderId }: Props) {
  const { s, lang } = useQrText();

  const qc = useQueryClient();

  const user = useAuthStore((state) => state.user);

  const [issued, setIssued] = useState<TableSessionResponse | null>(null);

  const [confirming, setConfirming] = useState<ConfirmAction>(null);

  const [busy, setBusy] = useState(false);

  const [error, setError] = useState("");

  const [notice, setNotice] = useState("");

  const query = useQuery({
    queryKey: ["qr-table", user?.id, user?.branchId, tableId],

    queryFn: () => apiGet<QrTable>(`/qr/tables/${tableId}`),

    enabled: !!user?.branchId && Number.isInteger(tableId),

    refetchInterval: 4000,
  });

  const table = query.data;

  const refresh = async () => {
    await Promise.all([
      query.refetch(),

      qc.invalidateQueries({
        queryKey: ["qr-tables"],
      }),
    ]);
  };

  const handleError = (err: unknown) => {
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
  };

  const openSession = async () => {
    if (
      busy ||
      !table?.qrToken ||
      table.orderId !== orderId ||
      table.orderConflict ||
      table.status !== "OCCUPIED"
    ) {
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    setIssued(null);

    try {
      const result = await apiPost<TableSessionResponse>(
        `/qr/tables/${tableId}/session`,
        {},
      );

      if (result.orderId !== orderId) {
        throw new Error("Unexpected order");
      }

      await refresh();

      setIssued(result);
      setConfirming(null);
    } catch (err) {
      handleError(err);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const closeSession = async () => {
    if (busy || table?.orderId !== orderId) {
      return;
    }

    setBusy(true);
    setError("");
    setNotice("");
    setIssued(null);

    try {
      await apiPost<{ ok: boolean }>(`/qr/tables/${tableId}/session/close`, {});

      setConfirming(null);
      setNotice(s.closedSuccess);

      await refresh();
    } catch (err) {
      handleError(err);
      await refresh();
    } finally {
      setBusy(false);
    }
  };

  const available =
    !!table &&
    !!table.qrToken &&
    table.orderId === orderId &&
    table.status === "OCCUPIED" &&
    !table.orderConflict &&
    !query.isError;

  const modalAvailable =
    !!issued &&
    available &&
    table.sessionActive &&
    issued.orderId === table.orderId &&
    issued.expiresAt === table.expiresAt;

  return (
    <section className="mb-5 space-y-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <header className="flex items-start gap-3">
        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-blue-500/10">
          <Icon name="table" className="size-6 text-tone-blue" />
        </div>

        <div className="min-w-0 flex-1">
          <h2 className="font-bold">{s.sessionTitle}</h2>

          <p className="mt-1 text-xs leading-relaxed text-muted">
            {s.sessionDescription}
          </p>
        </div>
      </header>

      {query.isPending && <p className="text-sm text-muted">{s.loading}</p>}

      {query.isError && (
        <div className="rounded-xl bg-red-500/10 p-3">
          <p className="text-sm text-tone-red">{s.error}</p>

          <button
            type="button"
            onClick={() => void query.refetch()}
            className="mt-2 text-sm font-semibold text-accent"
          >
            {s.retry}
          </button>
        </div>
      )}

      {table && !query.isError && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-canvas p-3">
            <span className="text-sm font-semibold">
              {s.table} {String(table.number).padStart(2, "0")}
            </span>

            <span
              className={`rounded-md px-2.5 py-1 text-xs font-bold ${
                table.sessionActive
                  ? "bg-green-700 text-white"
                  : "bg-slate-600 text-white"
              }`}
            >
              {table.sessionActive ? s.active : s.inactive}
            </span>
          </div>

          {table.sessionActive && table.expiresAt && (
            <div className="flex items-center gap-2 text-xs text-muted">
              <Icon name="clock" className="size-4 text-accent" />
              {s.expires}: {formatQrDate(table.expiresAt, lang)}
            </div>
          )}

          {!table.qrToken && (
            <p className="rounded-xl bg-amber-500/10 p-3 text-sm text-tone-amber">
              {s.noQr}
            </p>
          )}

          {table.orderConflict && (
            <p className="rounded-xl bg-red-500/10 p-3 text-sm text-tone-red">
              {s.orderConflict}
            </p>
          )}

          {table.qrToken && !table.orderConflict && !available && (
            <p className="text-sm text-muted">{s.noOrder}</p>
          )}

          {available && (
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  if (table.sessionActive) {
                    setConfirming("renew");
                  } else {
                    void openSession();
                  }
                }}
                className="min-h-12 rounded-xl bg-blue-600 px-4 py-3 text-sm font-bold text-white hover:brightness-110 disabled:opacity-50"
              >
                {busy
                  ? s.processing
                  : table.sessionActive
                    ? s.renewSession
                    : s.openSession}
              </button>

              {table.sessionActive && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirming("close")}
                  className="min-h-12 rounded-xl border border-red-500/40 px-4 py-3 text-sm font-semibold text-tone-red disabled:opacity-50"
                >
                  {s.closeSession}
                </button>
              )}
            </div>
          )}

          {confirming && available && (
            <div className="space-y-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3">
              <p className="text-sm text-tone-amber">
                {confirming === "renew" ? s.renewWarning : s.closeWarning}
              </p>

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setConfirming(null)}
                  className="rounded-lg border border-line px-4 py-2 text-sm font-semibold disabled:opacity-40"
                >
                  {s.cancel}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    if (confirming === "renew") {
                      void openSession();
                    } else {
                      void closeSession();
                    }
                  }}
                  className="rounded-lg bg-amber-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
                >
                  {busy ? s.processing : s.confirm}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-xl bg-red-500/10 p-3 text-sm text-tone-red"
        >
          {error}
        </p>
      )}

      {notice && (
        <p
          role="status"
          className="rounded-xl bg-green-500/10 p-3 text-sm text-tone-green"
        >
          {notice}
        </p>
      )}

      {issued && modalAvailable && (
        <TableQrModal
          url={sessionQrUrl(issued.qrToken, issued.sessionToken)}
          tableNumber={issued.tableNumber}
          branchName={table.branchName}
          temporary
          expiresAt={issued.expiresAt}
          onClose={() => setIssued(null)}
        />
      )}
    </section>
  );
}
