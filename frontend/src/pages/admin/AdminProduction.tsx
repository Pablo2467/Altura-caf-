import { useState } from "react";

import type { FormEvent } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { ApiError, apiGet, apiPatch, apiPost } from "../../services/api";

import { useAuthStore } from "../../stores/authStore";

import { useProductionText } from "../../i18n/productionTranslations";

import type { ProductionConfig } from "../../types/production";

type Command =
  | { type: "enable" }
  | {
      type: "create";
      nameEs: string;
      nameEn: string;
      targetMinutes: number;
    }
  | {
      type: "route";
      productId: number;
      stationId: number;
    }
  | {
      type: "member";
      userId: number;
      stationId: number;
      assigned: boolean;
    };

const inputClass =
  "min-h-11 w-full rounded-xl border border-line bg-canvas px-3 py-2 text-sm text-ink outline-none focus:border-accent";

export default function AdminProduction() {
  const { s, english } = useProductionText();

  const qc = useQueryClient();

  const user = useAuthStore((state) => state.user);

  const [nameEs, setNameEs] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [target, setTarget] = useState(10);

  const [confirmEnable, setConfirmEnable] = useState(false);

  const queryKey = ["production-config", user?.id, user?.branchId];

  const config = useQuery({
    queryKey,

    queryFn: () => apiGet<ProductionConfig>("/production/config"),

    enabled: !!user?.branchId,
  });

  const change = useMutation({
    mutationFn: (command: Command) => {
      switch (command.type) {
        case "enable":
          return apiPost<unknown>("/production/enable", {});

        case "create":
          return apiPost<unknown>("/production/stations", {
            nameEs: command.nameEs,
            nameEn: command.nameEn,
            targetMinutes: command.targetMinutes,
          });

        case "route":
          return apiPatch<unknown>("/production/routes", {
            productId: command.productId,
            stationId: command.stationId,
          });

        case "member":
          return apiPatch<unknown>("/production/members", {
            userId: command.userId,
            stationId: command.stationId,
            assigned: command.assigned,
          });
      }
    },

    onSuccess: async (_, command) => {
      if (command.type === "create") {
        setNameEs("");
        setNameEn("");
        setTarget(10);
      }

      if (command.type === "enable") {
        setConfirmEnable(false);
      }

      await Promise.all([
        qc.invalidateQueries({
          queryKey: ["production-config"],
        }),

        qc.invalidateQueries({
          queryKey: ["production-board"],
        }),
      ]);
    },
  });

  const busy = change.isPending;

  const create = (event: FormEvent) => {
    event.preventDefault();

    if (
      busy ||
      nameEs.trim().length < 2 ||
      nameEn.trim().length < 2 ||
      !Number.isInteger(target) ||
      target < 1 ||
      target > 180
    ) {
      return;
    }

    change.mutate({
      type: "create",
      nameEs: nameEs.trim(),
      nameEn: nameEn.trim(),
      targetMinutes: target,
    });
  };

  if (!user?.branchId) {
    return (
      <p className="rounded-xl bg-surface p-5 text-muted">{s.unauthorized}</p>
    );
  }

  if (config.isPending) {
    return <p className="rounded-xl bg-surface p-5 text-muted">{s.loading}</p>;
  }

  if (config.isError) {
    return (
      <div className="rounded-xl border border-line bg-surface p-5">
        <p className="text-tone-red">{s.error}</p>

        <button
          type="button"
          onClick={() => void config.refetch()}
          className="mt-3 rounded-xl bg-action px-4 py-2 font-bold text-on-action"
        >
          {s.retry}
        </button>
      </div>
    );
  }

  const data = config.data;

  const general = data.stations.find((station) => station.code === "GENERAL");

  const colors = [
    "bg-blue-600",
    "bg-violet-700",
    "bg-amber-700",
    "bg-emerald-700",
    "bg-red-700",
    "bg-cyan-700",
  ];

  const error =
    change.error instanceof ApiError && !english
      ? change.error.message
      : s.error;

  return (
    <div className="min-w-0 space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-accent">
          Kodelia Production
        </p>

        <h1 className="mt-2 text-3xl font-black tracking-tight">
          {s.management}
        </h1>

        <p className="mt-2 text-sm text-muted">
          {data.branch.name} · {s.description}
        </p>
      </header>

      {change.isError && (
        <p
          role="alert"
          className="rounded-xl bg-red-500/10 p-4 text-sm text-tone-red"
        >
          {error}
        </p>
      )}

      {change.isSuccess && (
        <p
          role="status"
          className="rounded-xl bg-green-500/10 p-4 text-sm text-tone-green"
        >
          {s.saved}
        </p>
      )}

      {!data.branch.productionEnabled ? (
        <section className="space-y-4 rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-xl font-bold">{s.enable}</h2>

          <p className="text-sm text-muted">{s.enableHint}</p>

          {confirmEnable && (
            <p className="rounded-xl bg-amber-500/10 p-3 text-sm text-tone-amber">
              {s.enableWarning}
            </p>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => {
              if (!confirmEnable) {
                setConfirmEnable(true);
              } else {
                change.mutate({
                  type: "enable",
                });
              }
            }}
            className="min-h-12 rounded-xl bg-action px-5 py-3 text-sm font-bold text-on-action disabled:opacity-50"
          >
            {busy ? s.processing : confirmEnable ? s.enable : s.enable}
          </button>
        </section>
      ) : (
        <>
          <div className="rounded-xl bg-emerald-700 p-4 font-bold text-white">
            {s.enabled}
          </div>

          <section className="space-y-3">
            <h2 className="text-xl font-bold">{s.stations}</h2>

            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
              {data.stations.map((station, index) => (
                <article
                  key={station.id}
                  className={`space-y-3 rounded-2xl p-5 text-white ${colors[index % colors.length]}`}
                >
                  <p className="text-xs font-bold uppercase tracking-widest opacity-80">
                    Kodelia Production
                  </p>

                  <h3 className="text-xl font-bold">
                    {english ? station.nameEn : station.nameEs}
                  </h3>

                  <p className="text-3xl font-black tabular-nums">
                    {station.targetMinutes}
                    <span className="ml-1 text-sm">min</span>
                  </p>

                  <p className="text-xs opacity-90">{s.target}</p>

                  <p className="rounded-lg bg-black/15 p-2 text-xs">
                    {station.code === "GENERAL"
                      ? s.general
                      : `${s.members}: ${station.members?.length ?? 0}`}
                  </p>
                </article>
              ))}
            </div>
          </section>

          <form
            onSubmit={create}
            className="space-y-4 rounded-2xl border border-line bg-surface p-5"
          >
            <h2 className="text-lg font-bold">{s.newStation}</h2>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="space-y-1">
                <span className="text-xs font-medium text-muted">
                  {s.nameEs}
                </span>

                <input
                  required
                  minLength={2}
                  maxLength={80}
                  disabled={busy}
                  value={nameEs}
                  onChange={(event) => setNameEs(event.target.value)}
                  className={inputClass}
                />
              </label>

              <label className="space-y-1">
                <span className="text-xs font-medium text-muted">
                  {s.nameEn}
                </span>

                <input
                  required
                  minLength={2}
                  maxLength={80}
                  disabled={busy}
                  value={nameEn}
                  onChange={(event) => setNameEn(event.target.value)}
                  className={inputClass}
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted">{s.target}</span>

              <input
                required
                type="number"
                min={1}
                max={180}
                step={1}
                disabled={busy}
                value={target}
                onChange={(event) => setTarget(Number(event.target.value))}
                className={inputClass}
              />
            </label>

            <button
              type="submit"
              disabled={busy}
              className="min-h-11 rounded-xl bg-action px-5 py-3 text-sm font-bold text-on-action disabled:opacity-50"
            >
              {busy ? s.processing : s.create}
            </button>
          </form>

          <section className="space-y-4 rounded-2xl border border-line bg-surface p-5">
            <h2 className="text-lg font-bold">{s.products}</h2>

            <p className="text-xs text-muted">{s.generalHint}</p>

            {data.products.length === 0 && (
              <p className="text-sm text-muted">{s.noProducts}</p>
            )}

            <div className="grid gap-3 lg:grid-cols-2">
              {data.products.map((product) => {
                const route = data.routes.find(
                  (entry) => entry.productId === product.id,
                );

                return (
                  <label
                    key={product.id}
                    className="space-y-2 rounded-xl bg-canvas p-3"
                  >
                    <span className="block text-sm font-semibold">
                      {english ? product.nameEn : product.nameEs}
                    </span>

                    <select
                      disabled={busy}
                      value={route?.stationId ?? general?.id ?? ""}
                      onChange={(event) =>
                        change.mutate({
                          type: "route",
                          productId: product.id,
                          stationId: Number(event.target.value),
                        })
                      }
                      className={inputClass}
                    >
                      {data.stations.map((station) => (
                        <option key={station.id} value={station.id}>
                          {english ? station.nameEn : station.nameEs}
                        </option>
                      ))}
                    </select>
                  </label>
                );
              })}
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-bold">{s.assignment}</h2>

            {data.members.length === 0 && (
              <p className="rounded-xl bg-amber-500/10 p-4 text-sm text-tone-amber">
                {s.noMembers}
              </p>
            )}

            <div className="grid gap-3 xl:grid-cols-2">
              {data.stations
                .filter((station) => station.code !== "GENERAL")
                .map((station) => (
                  <article
                    key={station.id}
                    className="space-y-3 rounded-2xl border border-line bg-surface p-4"
                  >
                    <h3 className="font-bold">
                      {english ? station.nameEn : station.nameEs}
                    </h3>

                    {data.members.map((member) => {
                      const assigned =
                        station.members?.some(
                          (entry) => entry.userId === member.id,
                        ) ?? false;

                      return (
                        <label
                          key={member.id}
                          className="flex min-h-12 items-center justify-between gap-3 rounded-xl bg-canvas p-3"
                        >
                          <span className="text-sm font-medium">
                            {member.name}
                          </span>

                          <input
                            type="checkbox"
                            checked={assigned}
                            disabled={busy}
                            onChange={(event) =>
                              change.mutate({
                                type: "member",
                                userId: member.id,
                                stationId: station.id,
                                assigned: event.target.checked,
                              })
                            }
                            className="size-5 accent-emerald-600"
                          />
                        </label>
                      );
                    })}
                  </article>
                ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
