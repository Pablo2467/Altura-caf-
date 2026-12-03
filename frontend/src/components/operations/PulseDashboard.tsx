import type { PulseResponse } from "../../types/operations";

import { useOperationsText } from "../../i18n/operationsTranslations";

import {
  EmptyOperations,
  MetricCard,
  OperationsPanel,
} from './OperationsUI';

import {
  useOperationFormat,
} from './useOperationFormat';

export default function PulseDashboard({ data }: { data: PulseResponse }) {
  const { s, english } = useOperationsText();

  const { money, number, percent, duration } = useOperationFormat();

  const summary = data.summary;

  const maxHourly = Math.max(1, ...data.hourly.map((hour) => hour.orders));

  const peak = data.hourly.reduce<PulseResponse["hourly"][number] | null>(
    (best, hour) =>
      hour.orders > 0 && (!best || hour.orders > best.orders) ? hour : best,
    null,
  );

  const maxStation = Math.max(
    1,
    ...data.stations.map((station) => station.averageTotal ?? 0),
  );

  const maxProduct = Math.max(
    1,
    ...data.topProducts.map((product) => product.units),
  );

  return (
    <div className="min-w-0 space-y-6">
      {/* INDICADORES COMERCIALES */}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard
          label={s.revenue}
          value={money(summary.revenue)}
          color="green"
          detail="COP"
        />

        <MetricCard
          label={s.paidOrders}
          value={number(summary.paidOrders)}
          color="blue"
        />

        <MetricCard
          label={s.averageTicket}
          value={money(summary.averageTicket)}
          color="amber"
        />

        <MetricCard
          label={s.onTime}
          value={percent(summary.onTimePercentage)}
          color="purple"
          detail={`${number(summary.completedLines)} ${s.completedLines.toLowerCase()}`}
        />
      </section>

      {/* DEMANDA HORARIA */}

      <OperationsPanel title={s.hourly} description={s.hourlyHint}>
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-canvas p-4">
            <p className="text-xs font-semibold text-muted">
              {s.createdOrders}
            </p>

            <p className="mt-1 text-2xl font-black">
              {number(summary.createdOrders)}
            </p>
          </div>

          <div className="rounded-xl bg-canvas p-4">
            <p className="text-xs font-semibold text-muted">{s.peakHour}</p>

            <p className="mt-1 text-2xl font-black">
              {peak ? `${String(peak.hour).padStart(2, "0")}:00` : s.noData}
            </p>
          </div>
        </div>

        {summary.createdOrders === 0 ? (
          <EmptyOperations text={s.noData} />
        ) : (
          <div className="overflow-x-auto pb-2">
            <div className="flex h-56 min-w-[720px] items-end gap-2">
              {data.hourly.map((hour) => {
                const isPeak = peak?.hour === hour.hour;

                return (
                  <div
                    key={hour.hour}
                    className="flex h-full min-w-0 flex-1 flex-col justify-end gap-2"
                  >
                    <p className="text-center text-xs font-semibold tabular-nums text-muted">
                      {hour.orders}
                    </p>

                    <div
                      className={`rounded-t-md ${
                        isPeak ? "bg-amber-500" : "bg-blue-600"
                      }`}
                      style={{
                        height:
                          hour.orders > 0
                            ? `${(hour.orders / maxHourly) * 75}%`
                            : "2px",
                      }}
                      title={`${String(hour.hour).padStart(2, "0")}:00 · ${hour.orders} ${s.orders}`}
                    />

                    <p className="text-center text-[10px] tabular-nums text-muted">
                      {String(hour.hour).padStart(2, "0")}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </OperationsPanel>

      {/* METRICAS DE PRODUCCION */}

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard
          label={s.completedUnits}
          value={number(summary.completedUnits)}
          color="cyan"
        />

        <MetricCard
          label={s.waiting}
          value={duration(summary.averageWaiting)}
          color="amber"
        />

        <MetricCard
          label={s.preparingTime}
          value={duration(summary.averagePreparation)}
          color="blue"
        />

        <MetricCard
          label={s.totalTime}
          value={duration(summary.averageTotal)}
          color="purple"
        />
      </section>

      <OperationsPanel title={s.production} description={s.productionHint}>
        {summary.completedLines === 0 && (
          <EmptyOperations text={s.noProduction} />
        )}

        <div className="space-y-4">
          {data.stations.map((station) => (
            <article
              key={station.stationId}
              className="space-y-3 rounded-xl bg-canvas p-4"
            >
              <header className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-bold">
                  {english ? station.nameEn : station.nameEs}
                </h3>

                <span className="rounded-lg bg-raised px-3 py-1.5 text-xs font-semibold">
                  {number(station.completedLines)}{" "}
                  {s.completedLines.toLowerCase()}
                </span>
              </header>

              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <div>
                  <p className="text-xs text-muted">{s.waiting}</p>

                  <p className="font-bold">
                    {duration(station.averageWaiting)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted">{s.preparingTime}</p>

                  <p className="font-bold">
                    {duration(station.averagePreparation)}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted">{s.totalTime}</p>

                  <p className="font-bold">{duration(station.averageTotal)}</p>
                </div>

                <div>
                  <p className="text-xs text-muted">{s.onTime}</p>

                  <p className="font-bold">
                    {percent(station.onTimePercentage)}
                  </p>
                </div>
              </div>

              <div className="flex h-3 overflow-hidden rounded-full bg-raised">
                <div
                  className="bg-amber-500"
                  style={{
                    width: `${((station.averageWaiting ?? 0) / maxStation) * 100}%`,
                  }}
                />

                <div
                  className="bg-blue-600"
                  style={{
                    width: `${((station.averagePreparation ?? 0) / maxStation) * 100}%`,
                  }}
                />
              </div>
            </article>
          ))}
        </div>

        <div className="flex flex-wrap gap-4 text-xs text-muted">
          <span className="flex items-center gap-2">
            <span className="size-3 rounded-sm bg-amber-500" />
            {s.waiting}
          </span>

          <span className="flex items-center gap-2">
            <span className="size-3 rounded-sm bg-blue-600" />
            {s.preparingTime}
          </span>
        </div>
      </OperationsPanel>

      {/* METRICAS DE RUSH */}

      <OperationsPanel title={s.service} description={s.serviceHint}>
        <div className="grid gap-3 lg:grid-cols-2">
          {data.service.map((service) => (
            <article
              key={service.type}
              className="space-y-3 rounded-xl bg-canvas p-4"
            >
              <h3 className="font-bold">{s.task[service.type]}</h3>

              <div className="rounded-lg bg-raised p-3">
                <p className="text-xs text-muted">{s.completedTasks}</p>

                <p className="text-2xl font-black">
                  {number(service.completed)}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs text-muted">{s.assignment}</p>

                  <p className="mt-1 font-bold">
                    {duration(service.averageAssignment)}
                  </p>

                  <p className="mt-1 text-xs text-muted">
                    {s.assignedSamples}: {service.assignedSamples}
                  </p>
                </div>

                <div>
                  <p className="text-xs text-muted">{s.resolution}</p>

                  <p className="mt-1 font-bold">
                    {duration(service.averageResolution)}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </OperationsPanel>

      {/* PRODUCTOS MAS VENDIDOS */}

      <OperationsPanel title={s.topProducts} description={s.productsHint}>
        {data.topProducts.length === 0 ? (
          <EmptyOperations text={s.noProducts} />
        ) : (
          <div className="space-y-3">
            {data.topProducts.map((product, index) => (
              <article
                key={product.productId}
                className="space-y-3 rounded-xl bg-canvas p-4"
              >
                <div className="flex items-start gap-3">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-action font-bold text-on-action">
                    {index + 1}
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="break-words font-bold">
                      {english ? product.nameEn : product.nameEs}
                    </p>

                    <p className="text-xs text-muted">
                      {number(product.units)} {s.units.toLowerCase()}
                    </p>
                  </div>

                  <span className="text-sm font-bold tabular-nums">
                    {money(product.revenue)}
                  </span>
                </div>

                <div className="h-2 overflow-hidden rounded-full bg-raised">
                  <div
                    className="h-full rounded-full bg-emerald-600"
                    style={{
                      width: `${(product.units / maxProduct) * 100}%`,
                    }}
                  />
                </div>
              </article>
            ))}
          </div>
        )}
      </OperationsPanel>
    </div>
  );
}
