import { useState } from "react";

import type { FlowResponse, FlowTable } from "../../types/operations";

import { useOperationsText } from "../../i18n/operationsTranslations";

import {
  EmptyOperations,
  MetricCard,
  OperationsPanel,
  ProgressBar,
} from './OperationsUI';

import {
  useOperationFormat,
} from './useOperationFormat';

function tableColor(table: FlowTable): string {
  if (table.inconsistent || table.lateTasks > 0 || table.lateProduction > 0) {
    return "bg-red-700 text-white";
  }

  if (table.status === "AVAILABLE") {
    return "bg-emerald-700 text-white";
  }

  if (table.status === "CLEANING") {
    return "bg-amber-400 text-amber-950";
  }

  switch (table.orderStatus) {
    case "READY":
      return "bg-violet-700 text-white";

    case "PENDING":
      return "bg-amber-600 text-white";

    case "DELIVERED":
      return "bg-cyan-800 text-white";

    default:
      return "bg-blue-600 text-white";
  }
}

export default function FlowDashboard({ data }: { data: FlowResponse }) {
  const { s, english } = useOperationsText();

  const { money, number, percent, duration } = useOperationFormat();

  const [selectedId, setSelectedId] = useState<number | null>(null);

  const selected = data.tables.find((table) => table.id === selectedId);

  const summary = data.summary;

  const lateTasks = data.tasks.filter((task) => task.late);

  const inconsistentTables = data.tables.filter((table) => table.inconsistent);

  const alerts =
    lateTasks.length + data.lateItems.length + inconsistentTables.length;

  return (
    <div className="min-w-0 space-y-6">
      {/* INDICADORES OPERATIVOS */}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard
          label={s.occupancy}
          value={percent(summary.occupancy)}
          color="blue"
          detail={`${summary.occupied}/${summary.tables} ${s.tables.toLowerCase()}`}
        />

        <MetricCard
          label={s.activeOrders}
          value={number(summary.activeOrders)}
          color="purple"
        />

        <MetricCard
          label={s.readyOrders}
          value={number(summary.readyOrders)}
          color="green"
        />

        <MetricCard
          label={s.activeTasks}
          value={number(summary.activeTasks)}
          color="cyan"
        />

        <MetricCard
          label={s.available}
          value={number(summary.available)}
          color="green"
        />

        <MetricCard
          label={s.cleaning}
          value={number(summary.cleaning)}
          color="amber"
        />

        <MetricCard
          label={s.lateTasks}
          value={number(summary.lateTasks)}
          color="red"
        />

        <MetricCard
          label={s.lateProduction}
          value={number(summary.lateProduction)}
          color="red"
        />
      </section>

      {/* MAPA DE MESAS */}

      <OperationsPanel title={s.tableMap}>
        {data.tables.length === 0 ? (
          <EmptyOperations text={s.noTables} />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
            {data.tables.map((table) => {
              const active = table.id === selectedId;

              return (
                <button
                  key={table.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedId(active ? null : table.id)}
                  className={`min-h-36 space-y-3 rounded-2xl p-4 text-left shadow-sm transition hover:brightness-110 ${tableColor(table)} ${
                    active
                      ? "ring-2 ring-accent ring-offset-2 ring-offset-canvas"
                      : ""
                  }`}
                >
                  <p className="text-2xl font-black">
                    {s.table} {String(table.number).padStart(2, "0")}
                  </p>

                  <p className="text-xs font-semibold">
                    {table.orderStatus
                      ? s.status[table.orderStatus]
                      : s.status[table.status]}
                  </p>

                  {table.orderId !== null && (
                    <p className="rounded-lg bg-black/15 px-2 py-1.5 text-sm font-bold">
                      {money(table.total)}
                    </p>
                  )}

                  {table.activeTasks > 0 && (
                    <p className="text-xs">
                      {s.activeTasks}: {table.activeTasks}
                    </p>
                  )}

                  {table.lateTasks + table.lateProduction > 0 && (
                    <p className="rounded-lg bg-black/20 p-2 text-xs font-bold">
                      {s.alerts}: {table.lateTasks + table.lateProduction}
                    </p>
                  )}

                  {table.inconsistent && (
                    <p className="text-xs font-bold">{s.inconsistent}</p>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* DETALLE DE LA MESA SELECCIONADA */}

        {selected && (
          <div className="space-y-4 rounded-2xl border border-line bg-canvas p-4 sm:p-5">
            <h3 className="text-xl font-black">
              {s.table} {String(selected.number).padStart(2, "0")}
            </h3>

            <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
              <div>
                <p className="text-xs text-muted">{s.waiter}</p>

                <p className="font-bold">{selected.waiter ?? s.noData}</p>
              </div>

              <div>
                <p className="text-xs text-muted">{s.consumption}</p>

                <p className="font-bold">{money(selected.total)}</p>
              </div>

              <div>
                <p className="text-xs text-muted">{s.openTime}</p>

                <p className="font-bold">{duration(selected.openSeconds)}</p>
              </div>

              <div>
                <p className="text-xs text-muted">{s.activeTasks}</p>

                <p className="font-bold">{selected.activeTasks}</p>
              </div>
            </div>

            {selected.productionManaged && (
              <div className="space-y-2 text-tone-green">
                <div className="flex justify-between gap-3 text-sm">
                  <span>{s.progress}</span>

                  <span className="font-bold">
                    {selected.readyLines}/{selected.totalLines}
                  </span>
                </div>

                <ProgressBar
                  value={
                    selected.totalLines > 0
                      ? (selected.readyLines / selected.totalLines) * 100
                      : 0
                  }
                />
              </div>
            )}
          </div>
        )}
      </OperationsPanel>

      {/* ALERTAS */}

      <OperationsPanel
        title={`${s.alerts} · ${alerts}`}
        description={s.attentionHint}
      >
        {alerts === 0 && (
          <div className="rounded-xl bg-emerald-700 p-4 text-sm font-semibold text-white">
            {s.noAlerts}
          </div>
        )}

        <div className="grid gap-3 lg:grid-cols-2">
          {lateTasks.map((task) => (
            <article
              key={`task-${task.id}`}
              className="space-y-2 rounded-xl bg-red-700 p-4 text-white"
            >
              <p className="text-xs font-bold uppercase opacity-85">
                Kodelia Rush
              </p>

              <h3 className="font-black">
                {s.table} {task.tableNumber}
                {" · "}
                {s.task[task.type]}
              </h3>

              <p className="text-sm">
                {s.elapsed}: {duration(task.ageSeconds)}
              </p>

              <p className="text-xs">
                {task.assignedTo
                  ? `${s.assigned}: ${task.assignedTo}`
                  : s.unassigned}
              </p>
            </article>
          ))}

          {data.lateItems.map((item) => {
            const station = data.stations.find(
              (entry) => entry.id === item.stationId,
            );

            return (
              <article
                key={`item-${item.itemId}`}
                className="space-y-2 rounded-xl bg-amber-400 p-4 text-amber-950"
              >
                <p className="text-xs font-bold uppercase">
                  Kodelia Production
                </p>

                <h3 className="font-black">
                  {s.table} {item.tableNumber}
                  {" · "}
                  {item.quantity} × {english ? item.nameEn : item.nameEs}
                </h3>

                <p className="text-sm">
                  {station
                    ? english
                      ? station.nameEn
                      : station.nameEs
                    : s.station}
                </p>

                <p className="text-sm">
                  {s.elapsed}: {duration(item.ageSeconds)}
                </p>

                <p className="text-xs font-bold">
                  {s.target}: {item.targetMinutes} min
                </p>
              </article>
            );
          })}

          {inconsistentTables.map((table) => (
            <article
              key={`table-${table.id}`}
              className="space-y-2 rounded-xl bg-red-700 p-4 text-white"
            >
              <h3 className="font-black">
                {s.table} {table.number}
                {" · "}
                {s.inconsistent}
              </h3>

              <p className="text-sm">{s.inconsistentHint}</p>
            </article>
          ))}
        </div>
      </OperationsPanel>

      {/* CARGA DE LAS ESTACIONES */}

      <OperationsPanel title={s.stationLoad}>
        {!data.branch.productionEnabled && (
          <EmptyOperations text={s.productionDisabled} />
        )}

        <div className="grid gap-3 lg:grid-cols-2">
          {data.stations.map((station) => {
            const total = station.pending + station.preparing + station.ready;

            return (
              <article
                key={station.id}
                className="space-y-4 rounded-xl bg-canvas p-4"
              >
                <header className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold">
                    {english ? station.nameEn : station.nameEs}
                  </h3>

                  {station.late > 0 && (
                    <span className="rounded-lg bg-red-700 px-3 py-1 text-xs font-bold text-white">
                      {station.late} {s.late.toLowerCase()}
                    </span>
                  )}
                </header>

                <div className="grid grid-cols-3 gap-2">
                  {[
                    {
                      label: s.pending,
                      value: station.pending,
                      color: "bg-amber-400 text-amber-950",
                    },
                    {
                      label: s.preparing,
                      value: station.preparing,
                      color: "bg-blue-600 text-white",
                    },
                    {
                      label: s.ready,
                      value: station.ready,
                      color: "bg-violet-700 text-white",
                    },
                  ].map((metric) => (
                    <div
                      key={metric.label}
                      className={`rounded-xl p-3 ${metric.color}`}
                    >
                      <p className="text-2xl font-black">{metric.value}</p>

                      <p className="text-xs font-medium">{metric.label}</p>
                    </div>
                  ))}
                </div>

                <div className="flex h-3 overflow-hidden rounded-full bg-raised">
                  <div
                    className="bg-amber-500"
                    style={{
                      width: `${(station.pending / (total || 1)) * 100}%`,
                    }}
                  />

                  <div
                    className="bg-blue-600"
                    style={{
                      width: `${(station.preparing / (total || 1)) * 100}%`,
                    }}
                  />

                  <div
                    className="bg-violet-700"
                    style={{
                      width: `${(station.ready / (total || 1)) * 100}%`,
                    }}
                  />
                </div>

                <p className="text-xs text-muted">
                  {s.oldest}:{" "}
                  {station.pending + station.preparing > 0
                    ? duration(station.oldestSeconds)
                    : s.noData}
                </p>
              </article>
            );
          })}
        </div>
      </OperationsPanel>

      {/* SOLICITUDES ACTIVAS */}

      <OperationsPanel title={s.activeService}>
        {data.tasks.length === 0 ? (
          <EmptyOperations text={s.noTasks} />
        ) : (
          <div className="space-y-3">
            {data.tasks.map((task) => (
              <article
                key={task.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-canvas p-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-bold">
                    {s.table} {task.tableNumber}
                    {" · "}
                    {s.task[task.type]}
                  </p>

                  <p className="mt-1 text-xs text-muted">
                    {task.assignedTo
                      ? `${s.assigned}: ${task.assignedTo}`
                      : s.unassigned}
                  </p>
                </div>

                <div className="text-right">
                  <p className="text-sm font-bold tabular-nums">
                    {duration(task.ageSeconds)}
                  </p>

                  <span
                    className={`mt-1 inline-block rounded-lg px-3 py-1 text-xs font-bold ${
                      task.late
                        ? "bg-red-700 text-white"
                        : "bg-blue-600 text-white"
                    }`}
                  >
                    {task.late ? s.late : s.status[task.status]}
                  </span>
                </div>
              </article>
            ))}
          </div>
        )}
      </OperationsPanel>
    </div>
  );
}
