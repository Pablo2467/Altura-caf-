import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { apiGet } from "../../services/api";
import { useAuthStore } from "../../stores/authStore";
import type { TableSummary } from "../../types";
import { formatMoney, minutesSince } from "../../utils/format";
import { TABLE_VISUALS, VISUAL_ORDER, visualOf } from "../../utils/tableStatus";
import type { TableVisual } from "../../utils/tableStatus";
import StateBlock from "../../components/StateBlock";
import Icon from "../../components/Icon";
import type { IconName } from "../../components/Icon";

const STATUS_ICONS: Record<TableVisual, IconName> = { free: "table", pending: "clock", preparing: "coffee", ready: "bell", served: "check" };

export default function WaiterHome() {
  const { t, i18n } = useTranslation();
  const lang = i18n.resolvedLanguage;
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const [filter, setFilter] = useState<TableVisual | "all">("all");

  const tables = useQuery({
    queryKey: ["tables"],
    queryFn: () => apiGet<TableSummary[]>("/tables"),
    refetchInterval: 5000,
  });

  const list = tables.data ?? [];
  const ready = tables.isSuccess;
  const num = (n: number) => (ready ? n : "–");
  const counts: Record<TableVisual, number> = {
    free: 0,
    pending: 0,
    preparing: 0,
    ready: 0,
    served: 0,
  };
  list.forEach((tb) => counts[visualOf(tb)]++);
  const openTotal = list.reduce((sum, tb) => sum + tb.total, 0);
  const shown = list.filter(
    (tb) => filter === "all" || visualOf(tb) === filter,
  );

  return (
    <div className="space-y-6">
      {/* Encabezado */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">{t("waiter.title")}</h1>
          <p className="text-muted">
            {t("waiter.hello", { name: user?.name })} · {t("waiter.subtitle")}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-muted">
          <span className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-full ${tables.isSuccess ? "bg-emerald-500" : "bg-amber-500"}`} />
            {tables.isError ? t("ui.liveUnavailable") : tables.isSuccess ? t("waiter.live") : t("ui.liveLoading")}
          </span>
          <button
            onClick={() => tables.refetch()}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 font-medium text-muted hover:bg-raised"
          >
            <Icon name="refresh" className="size-4"/> {t("waiter.refresh")}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
        {[
          { label: t('waiter.filterAll'), value: num(list.length) },
          { label: t('ui.occupied'), value: num(list.length - counts.free) },
          { label: t('waiter.states.ready'), value: num(counts.ready) },
          { label: t('waiter.openAccounts'), value: ready ? formatMoney(openTotal, lang) : '–' },
        ].map(kpi => <div key={kpi.label} className="min-w-0 rounded-xl border border-line bg-surface p-3 sm:p-4"><p className="text-xs font-medium text-muted">{kpi.label}</p><p className="mt-2 break-words text-xl font-semibold tabular-nums text-ink sm:text-2xl">{kpi.value}</p></div>)}
      </div>
      {/* Aviso de pedidos listos */}
      {ready && counts.ready > 0 && (
        <button
          onClick={() => setFilter("ready")}
          className="flex w-full flex-wrap items-center justify-between gap-3 rounded-xl border border-fuchsia-500/40 bg-fuchsia-500/10 px-4 py-3 text-left text-tone-purple transition hover:bg-fuchsia-500/15"
        >
          <span className="flex items-center gap-3 text-sm font-semibold sm:text-base">
            <Icon name="bell" className="size-5 shrink-0"/>
            {t("waiter.readyBanner", { count: counts.ready })}
          </span>
          <span className="text-sm font-semibold">
            {t("waiter.seeReady")} →
          </span>
        </button>
      )}

      {/* Filtros (sirven también de leyenda) */}
      <div className="no-scrollbar -mx-3 flex snap-x gap-2 overflow-x-auto px-3 pb-1 sm:-mx-4 sm:px-4">
        <button
          onClick={() => setFilter("all")}
          aria-pressed={filter === "all"}
          className={`min-h-11 shrink-0 snap-start whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium ${
            filter === "all"
              ? "bg-inverse text-on-inverse"
              : "bg-overlay/10 text-muted"
          }`}
        >
          {t("waiter.filterAll")} · {num(list.length)}
        </button>
        {VISUAL_ORDER.map((k) => (
          <button
            key={k}
            onClick={() => setFilter(k)}
            aria-pressed={filter === k}
            className={`min-h-11 shrink-0 snap-start whitespace-nowrap rounded-xl px-4 py-2 text-sm font-medium transition ${
              filter === k ? TABLE_VISUALS[k].chipOn : TABLE_VISUALS[k].chipOff
            }`}
          >
            {t(`waiter.states.${k}`)} · {num(counts[k])}
          </button>
        ))}
      </div>

      <StateBlock
        loading={tables.isLoading}
        error={tables.isError}
        onRetry={() => tables.refetch()}
      />
      {tables.isSuccess && shown.length === 0 && (
        <p className="text-muted">{t("waiter.noTables")}</p>
      )}

      {/* Mesas */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {shown.map((tb) => {
          const kind = visualOf(tb);
          const v = TABLE_VISUALS[kind];
          return (
            <button
              key={tb.id}
              onClick={() => navigate(`/waiter/table/${tb.id}`)}
              className={`flex flex-col items-center min-w-0 rounded-2xl border p-3 text-center transition active:scale-[0.98] sm:p-5 ${v.card}`}
            >
              <Icon name={STATUS_ICONS[kind]} className={`mb-2 size-5 ${v.number}`}/><span className="text-xs font-medium text-muted">{t("ui.tableLabel")}</span>
              <span
                className={`text-3xl font-semibold tabular-nums leading-tight ${v.number}`}
              >
                {String(tb.number).padStart(2, "0")}
              </span>
              <span
                className={`mt-2 rounded-lg px-2 py-1 text-xs font-medium ${v.badge}`}
              >
                {t(`waiter.states.${kind}`)}
              </span>
              {tb.status === "OCCUPIED" ? (
                <>
                  <span className="mt-2 text-sm font-semibold text-ink">
                    {formatMoney(tb.total, lang)}
                  </span>
                  <span className="text-xs text-muted">
                    {t("waiter.since", { min: minutesSince(tb.openedAt) })}
                  </span>
                </>
              ) : (
                <span aria-hidden className="mt-2 text-xs">&nbsp;</span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
