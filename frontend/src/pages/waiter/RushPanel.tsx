import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";

import { apiGet, apiPatch } from "../../services/api";
import { useAuthStore } from "../../stores/authStore";

import type { ServiceTask, ServiceTaskType } from "../../types";

import StateBlock from "../../components/StateBlock";
import Icon from "../../components/Icon";
import type { IconName } from "../../components/Icon";

type TaskAction = "claim" | "release" | "complete";

const TASK_STYLE: Record<ServiceTaskType, { tone: string; icon: IconName }> = {
  ATTENTION: {
    tone: "kg-preparing",
    icon: "staff",
  },
  DELIVER_ORDER: {
    tone: "kg-ready",
    icon: "bell",
  },
  REQUEST_BILL: {
    tone: "kg-pending",
    icon: "receipt",
  },
  CLEAN_TABLE: {
    tone: "kg-gold",
    icon: "refresh",
  },
};

function isBlocked(task: ServiceTask) {
  return task.type === "REQUEST_BILL" && task.order.status !== "DELIVERED";
}

interface TaskCardProps {
  task: ServiceTask;
  userId: number;
  recommended: boolean;
  busy: boolean;
  onAction: (id: number, action: TaskAction) => void;
}

function TaskCard({
  task,
  userId,
  recommended,
  busy,
  onAction,
}: TaskCardProps) {
  const { t } = useTranslation();

  const style = TASK_STYLE[task.type];

  const tone = task.urgent ? "kg-urgent" : style.tone;

  const mine = task.assignedToId === userId;
  const open = task.status === "OPEN";
  const blocked = isBlocked(task);

  const needsOrder =
    task.type === "DELIVER_ORDER" || task.type === "REQUEST_BILL";

  return (
    <article
      className={`${tone} kg-play-card flex min-w-0 flex-col rounded-2xl p-4 sm:p-5`}
    >
      {recommended && (
        <p className="mb-3 text-[10px] font-extrabold uppercase tracking-widest">
          {t("rush.recommended")}
        </p>
      )}

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="kg-play-icon size-11">
            <Icon name={style.icon} className="size-6" />
          </span>

          <div>
            <p className="kg-play-muted text-xs font-semibold">
              {t("ui.tableLabel")}
            </p>
            <h3 className="kg-play-ink text-3xl font-extrabold tabular-nums">
              {String(task.order.table.number).padStart(2, "0")}
            </h3>
          </div>
        </div>

        <span className="kg-play-badge inline-flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-xs">
          <Icon name="clock" className="size-4" />
          {t("rush.age", { count: task.ageMinutes })}
        </span>
      </header>

      <div className="mt-4 space-y-2">
        <h4 className="kg-play-ink text-lg font-bold">
          {t(`rush.taskTypes.${task.type}`)}
        </h4>

        <p className="kg-play-muted text-sm font-medium">
          {t(`rush.descriptions.${task.type}`)}
        </p>

        {task.urgent && (
          <span className="kg-play-badge inline-flex rounded-lg px-2 py-1 text-xs">
            {t("rush.urgent")}
          </span>
        )}
      </div>

      <div className="kg-play-divider mt-4 space-y-2 border-t pt-3">
        <p className="kg-play-ink text-xs font-semibold">
          {task.assignedTo
            ? t("rush.assigned", {
                name: task.assignedTo.name,
              })
            : t("rush.unassigned")}
        </p>

        <p className="kg-play-muted text-xs">
          {t("rush.priority")}: {task.priority}
        </p>
      </div>

      {blocked && (
        <p className="kg-play-note mt-3 rounded-lg p-2 text-xs">
          {t("rush.waitDelivery")}
        </p>
      )}

      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        {open && (
          <button
            type="button"
            disabled={busy || blocked}
            onClick={() => onAction(task.id, "claim")}
            className="kg-play-action min-h-11 flex-1 gap-2 rounded-xl px-3 py-2 text-sm"
          >
            <Icon name="check" className="size-4" />
            {t("rush.claim")}
          </button>
        )}

        {mine && (
          <>
            {needsOrder ? (
              blocked ? (
                <span className="kg-play-badge rounded-xl p-3 text-xs">
                  {t("rush.waitDelivery")}
                </span>
              ) : (
                <Link
                  to={`/waiter/table/${task.order.table.id}`}
                  className="kg-play-action min-h-11 flex-1 gap-2 rounded-xl px-3 py-2 text-sm"
                >
                  {task.type === "REQUEST_BILL"
                    ? t("rush.openBill")
                    : t("rush.openOrder")}

                  <Icon name="arrow" className="size-4" />
                </Link>
              )
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => onAction(task.id, "complete")}
                className="kg-free kg-play-action min-h-11 flex-1 gap-2 rounded-xl px-3 py-2 text-sm"
              >
                <Icon name="check" className="size-4" />
                {t("rush.complete")}
              </button>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={() => onAction(task.id, "release")}
              className="kg-play-action min-h-11 rounded-xl px-3 py-2 text-xs"
            >
              {t("rush.release")}
            </button>
          </>
        )}

        {!open && !mine && (
          <p className="kg-play-badge w-full rounded-xl p-3 text-center text-xs">
            {t("rush.assignedOther")}
          </p>
        )}
      </div>
    </article>
  );
}

interface RushPanelProps {
  mineOnly?: boolean;
  tableId?: number;
}

export default function RushPanel({
  mineOnly = false,
  tableId,
}: RushPanelProps) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();

  const tasks = useQuery({
    queryKey: ["rush", user?.id, user?.branchId],
    queryFn: () => apiGet<ServiceTask[]>("/rush/tasks"),
    enabled: Boolean(user?.branchId),
    refetchInterval: 4000,
  });

  const action = useMutation({
    mutationFn: ({ id, operation }: { id: number; operation: TaskAction }) =>
      apiPatch(`/rush/tasks/${id}/${operation}`),

    onSettled: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: ["rush"] }),
        qc.invalidateQueries({ queryKey: ["tables"] }),
        qc.invalidateQueries({ queryKey: ["table-order"] }),
      ]),
  });

  if (!user?.branchId) {
    return (
      <p className="rounded-xl border border-line bg-surface p-4 text-muted">
        {t("rush.noBranch")}
      </p>
    );
  }

  const all = tasks.data ?? [];

  const mine = all.filter((task) => task.assignedToId === user.id);

  const urgent = all.filter((task) => task.urgent);

  const shown = all.filter((task) => {
    if (mineOnly && task.assignedToId !== user.id) {
      return false;
    }

    if (tableId !== undefined && task.order.table.id !== tableId) {
      return false;
    }

    return true;
  });

  const recommended = shown.find(
    (task) =>
      !isBlocked(task) &&
      (task.status === "OPEN" || task.assignedToId === user.id),
  );

  const kpis = [
    {
      label: t("rush.active"),
      value: all.length,
      tone: "kg-pending",
      icon: "clock" as const,
    },
    {
      label: t("rush.mine"),
      value: mine.length,
      tone: "kg-preparing",
      icon: "staff" as const,
    },
    {
      label: t("rush.urgent"),
      value: urgent.length,
      tone: "kg-urgent",
      icon: "bell" as const,
    },
  ];

  return (
    <section className="kg-ops min-w-0 space-y-5">
      <header className="kg-header flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="kg-eyebrow mb-2">{t("rush.center")}</p>

          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
            {t("rush.title")}
          </h1>

          <p className="mt-2 text-sm text-muted">{t("rush.subtitle")}</p>
        </div>

        <button
          type="button"
          disabled={tasks.isFetching}
          onClick={() => tasks.refetch()}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-surface px-3 text-sm font-semibold disabled:opacity-50"
        >
          <Icon
            name="refresh"
            className={`size-4 ${tasks.isFetching ? "animate-spin" : ""}`}
          />
          {t("waiter.refresh")}
        </button>
      </header>

      <div className="grid grid-cols-3 gap-2 pb-1 sm:gap-4">
        {kpis.map((kpi) => (
          <div
            key={kpi.label}
            className={`${kpi.tone} kg-play-kpi min-w-0 rounded-xl p-3 sm:p-4`}
          >
            <span className="kg-play-icon mb-2 size-9">
              <Icon name={kpi.icon} className="size-5" />
            </span>

            <p className="kg-play-ink text-2xl font-extrabold tabular-nums sm:text-3xl">
              {tasks.isSuccess ? kpi.value : "–"}
            </p>

            <p className="kg-play-muted mt-1 wrap-break-word text-[11px] font-semibold sm:text-sm">
              {kpi.label}
            </p>
          </div>
        ))}
      </div>

      {tableId !== undefined && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-surface p-3 text-sm">
          {t("rush.filteredTable")}

          <Link to="/waiter?view=rush" className="font-semibold text-accent">
            {t("rush.clearFilter")}
          </Link>
        </div>
      )}

      <StateBlock
        loading={tasks.isLoading}
        error={tasks.isError}
        onRetry={() => tasks.refetch()}
      />

      {action.isError && (
        <p
          role="alert"
          className="kg-urgent kg-play-card rounded-xl p-3 text-sm font-semibold"
        >
          {t("rush.error")}
        </p>
      )}

      {tasks.isSuccess && (
        <>
          <h2 className="text-lg font-bold">
            {mineOnly ? t("rush.mine") : t("rush.queue")}
          </h2>

          {shown.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center">
              <Icon name="check" className="mx-auto mb-3 size-8 text-muted" />

              <p className="text-sm text-muted">
                {mineOnly ? t("rush.emptyMine") : t("rush.empty")}
              </p>
            </div>
          ) : (
            <div className="grid gap-4 pb-2 md:grid-cols-2 xl:grid-cols-3">
              {shown.map((task) => (
                <TaskCard
                  key={task.id}
                  task={task}
                  userId={user.id}
                  recommended={recommended?.id === task.id}
                  busy={action.isPending}
                  onAction={(id, operation) => action.mutate({ id, operation })}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}
