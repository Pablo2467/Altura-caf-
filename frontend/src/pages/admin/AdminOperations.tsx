import { useState } from "react";

import { useQuery } from "@tanstack/react-query";

import { apiGet } from "../../services/api";

import { useAuthStore } from "../../stores/authStore";

import { useOperationsText } from "../../i18n/operationsTranslations";

import type {
  FlowResponse,
  OperationsAccess,
  PulseResponse,
  ReportDays,
} from "../../types/operations";

import { useOperationFormat } from "../../components/operations/useOperationFormat";
import PulseDashboard from "../../components/operations/PulseDashboard";

import FlowDashboard from "../../components/operations/FlowDashboard";

import Icon from "../../components/Icon";

type Mode = "pulse" | "flow";

const inputClass =
  "min-h-11 rounded-xl border border-line bg-canvas px-4 py-2 text-sm font-semibold text-ink outline-none focus:border-accent";

export default function AdminOperations({ mode }: { mode: Mode }) {
  const { s } = useOperationsText();

  const { dateTime } = useOperationFormat();

  const user = useAuthStore((state) => state.user);

  const [requestedBranch, setRequestedBranch] = useState<number | null>(null);

  const [days, setDays] = useState<ReportDays>(1);

  const isAdmin = user?.role === "ADMIN";

  const access = useQuery({
    queryKey: [
      "operations-branches",
      user?.id,
      user?.branchId,
      user?.canManageAllBranches,
    ],

    queryFn: () => apiGet<OperationsAccess>("/operations/branches"),

    enabled: isAdmin,

    staleTime: 0,

    refetchInterval: 30000,

    refetchIntervalInBackground: false,

    retry: false,
  });

  const allowed = access.data?.branches ?? [];

  const branchId =
    requestedBranch !== null &&
    allowed.some((branch) => branch.id === requestedBranch)
      ? requestedBranch
      : access.data?.defaultBranchId;

  const canQuery =
    isAdmin && access.isSuccess && !access.isError && branchId !== undefined;

  const pulse = useQuery({
    queryKey: [
      "operations-pulse",
      user?.id,
      user?.branchId,
      user?.canManageAllBranches,
      branchId,
      days,
    ],

    queryFn: () =>
      apiGet<PulseResponse>(
        `/operations/pulse?branchId=${branchId}&days=${days}`,
      ),

    enabled: canQuery && mode === "pulse",

    refetchInterval: 60000,

    refetchIntervalInBackground: false,

    retry: false,
  });

  const flow = useQuery({
    queryKey: [
      "operations-flow",
      user?.id,
      user?.branchId,
      user?.canManageAllBranches,
      branchId,
    ],

    queryFn: () =>
      apiGet<FlowResponse>(`/operations/flow?branchId=${branchId}`),

    enabled: canQuery && mode === "flow",

    refetchInterval: 5000,

    refetchIntervalInBackground: false,

    retry: false,
  });

  if (!isAdmin) {
    return (
      <p className="rounded-xl border border-line bg-surface p-5 text-tone-red">
        {s.error}
      </p>
    );
  }

  if (access.isPending) {
    return <p className="rounded-xl bg-surface p-5 text-muted">{s.loading}</p>;
  }

  if (access.isError) {
    return (
      <div className="space-y-3 rounded-xl border border-line bg-surface p-5">
        <p className="text-tone-red">{s.error}</p>

        <button
          type="button"
          onClick={() => void access.refetch()}
          className="rounded-xl bg-action px-4 py-2 font-bold text-on-action"
        >
          {s.retry}
        </button>
      </div>
    );
  }

  const current = mode === "pulse" ? pulse : flow;

  const generatedAt = current.data?.generatedAt;

  const title = mode === "pulse" ? s.pulseTitle : s.flowTitle;

  const description = mode === "pulse" ? s.pulseDescription : s.flowDescription;

  return (
    <div className="min-w-0 space-y-6">
      <header className="space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-accent">
              {mode === "pulse" ? s.pulse : s.flow}
            </p>

            <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">
              {title}
            </h1>

            <p className="mt-2 text-sm text-muted">{description}</p>
          </div>

          <button
            type="button"
            disabled={current.isFetching || !canQuery}
            onClick={() => {
              void current.refetch();
            }}
            className="flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-4 font-bold disabled:opacity-50"
          >
            <Icon name="refresh" className="size-4" />

            {current.isFetching ? s.updating : s.refresh}
          </button>
        </div>

        {/* FILTROS */}

        <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-line bg-surface p-4">
          <label className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-none">
            <span className="text-xs font-semibold text-muted">{s.branch}</span>

            <select
              value={branchId ?? ""}
              disabled={allowed.length <= 1}
              onChange={(event) =>
                setRequestedBranch(Number(event.target.value))
              }
              className={inputClass}
            >
              {allowed.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </label>

          {mode === "pulse" && (
            <label className="flex flex-col gap-2">
              <span className="text-xs font-semibold text-muted">
                {s.period}
              </span>

              <select
                value={days}
                onChange={(event) =>
                  setDays(Number(event.target.value) as ReportDays)
                }
                className={inputClass}
              >
                <option value={1}>{s.today}</option>

                <option value={7}>{s.days7}</option>

                <option value={30}>{s.days30}</option>
              </select>
            </label>
          )}

          {mode === "flow" && (
            <p className="flex items-center gap-2 rounded-xl bg-emerald-500/10 p-3 text-xs font-semibold text-tone-green">
              <span className="size-2 rounded-full bg-emerald-500" />
              {s.autoRefresh}
            </p>
          )}

          {generatedAt && (
            <p className="ml-auto text-xs text-muted">
              {s.updated}: {dateTime(generatedAt)}
            </p>
          )}
        </div>
      </header>

      {/* CONTENIDO */}

      {!canQuery ? (
        <p className="rounded-xl bg-surface p-5 text-muted">{s.noData}</p>
      ) : current.isError ? (
        <div
          role="alert"
          className="space-y-3 rounded-xl border border-line bg-surface p-5"
        >
          <p className="text-tone-red">{s.error}</p>

          <button
            type="button"
            onClick={() => void current.refetch()}
            className="rounded-xl bg-action px-4 py-2 font-bold text-on-action"
          >
            {s.retry}
          </button>
        </div>
      ) : current.isPending ? (
        <p className="rounded-xl bg-surface p-5 text-muted">{s.loading}</p>
      ) : mode === "pulse" && pulse.data ? (
        <>
          <p className="text-xs font-semibold text-muted">
            {pulse.data.range.startDate}
            {" — "}
            {pulse.data.range.endDate}
            {" · "}
            America/Bogota
          </p>

          <PulseDashboard data={pulse.data} />
        </>
      ) : mode === "flow" && flow.data ? (
        <FlowDashboard key={flow.data.branch.id} data={flow.data} />
      ) : null}
    </div>
  );
}
