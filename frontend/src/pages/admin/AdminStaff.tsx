import { useState } from "react";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { useTranslation } from "react-i18next";

import {
  ApiError,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
} from "../../services/api";

import { useAuthStore } from "../../stores/authStore";

import type { Role, StaffBranch, StaffMember } from "../../types";

import Icon from "../../components/Icon";

import StaffFormModal from "./StaffFormModal";
import type { StaffPayload } from "./StaffFormModal";

import PasswordModal from "./PasswordModal";

import StaffActionModal from "./StaffActionModal";
import type { StaffAction } from "./StaffActionModal";

// ==========================================
// TIPOS
// ==========================================

type StaffStatus = "active" | "inactive" | "archived";

type StatusFilter = StaffStatus | "all";

interface PendingAction {
  member: StaffMember;
  action: StaffAction;
}

// ==========================================
// CONSTANTES
// ==========================================

const ROLE_BADGE: Record<Role, string> = {
  ADMIN: "bg-violet-700 text-white",
  WAITER: "bg-blue-600 text-white",
  BARISTA: "bg-amber-400 text-amber-950",
};

const STATUS_BADGE: Record<StaffStatus, string> = {
  active: "bg-green-700 text-white",
  inactive: "bg-slate-700 text-white",
  archived: "bg-amber-700 text-white",
};

const ROLES: Role[] = ["ADMIN", "WAITER", "BARISTA"];

const STATUS_FILTERS: StatusFilter[] = [
  "active",
  "inactive",
  "archived",
  "all",
];

const selectCls =
  "min-h-11 w-full rounded-xl border border-line bg-surface px-3 py-2 text-sm font-medium text-ink outline-none focus:border-accent";

const buttonCls =
  "rounded-lg border border-line px-3 py-2 text-xs font-semibold hover:bg-raised disabled:cursor-not-allowed disabled:opacity-40";

function statusOf(member: StaffMember): StaffStatus {
  if (member.archivedAt) {
    return "archived";
  }

  return member.active ? "active" : "inactive";
}

// ==========================================
// COMPONENTE PRINCIPAL
// ==========================================

export default function AdminStaff() {
  const { t, i18n } = useTranslation();

  const qc = useQueryClient();

  const me = useAuthStore((state) => state.user);

  const isGlobal = me?.role === "ADMIN" && me.canManageAllBranches === true;

  // ========================================
  // ESTADOS
  // ========================================

  const [search, setSearch] = useState("");

  const [role, setRole] = useState<Role | "all">("all");

  const [branchFilter, setBranchFilter] = useState<number | "all">("all");

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("active");

  const [editing, setEditing] = useState<StaffMember | "new" | null>(null);

  const [resetting, setResetting] = useState<StaffMember | null>(null);

  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null,
  );

  const [formError, setFormError] = useState<string | null>(null);

  const [notice, setNotice] = useState<string | null>(null);

  // ========================================
  // CONSULTAS
  // ========================================

  const users = useQuery({
    queryKey: ["admin-users", me?.id, me?.branchId, isGlobal],

    queryFn: () => apiGet<StaffMember[]>("/admin/users"),

    enabled: !!me,
  });

  const branches = useQuery({
    queryKey: ["admin-staff-branches", me?.id, me?.branchId, isGlobal],

    queryFn: () => apiGet<StaffBranch[]>("/admin/users/branches"),

    enabled: !!me,
  });

  const refresh = async () => {
    await Promise.all([
      qc.invalidateQueries({
        queryKey: ["admin-users"],
      }),

      qc.invalidateQueries({
        queryKey: ["admin-staff-branches"],
      }),
    ]);
  };

  // ========================================
  // ERRORES
  // ========================================

  const errorMessage = (error: unknown): string => {
    if (error instanceof ApiError) {
      if (error.status === 403 || error.status === 404) {
        return t("admin.staff.accessDenied");
      }

      if (error.status === 401) {
        return t("admin.staff.sessionExpired");
      }

      if (
        (error.status === 400 || error.status === 409) &&
        i18n.language.startsWith("es")
      ) {
        return error.message;
      }

      if (error.status === 409) {
        return t("admin.staff.conflict");
      }
    }

    return t("admin.staff.saveError");
  };

  // ========================================
  // CREAR Y EDITAR
  // ========================================

  const save = useMutation({
    mutationFn: ({
      data,
      target,
    }: {
      data: StaffPayload;
      target: StaffMember | "new";
    }) => {
      if (target === "new") {
        return apiPost<StaffMember>("/admin/users", {
          name: data.name,
          email: data.email,
          role: data.role,
          password: data.password,
          branchId: data.branchId,
        });
      }

      const payload: {
        name: string;
        email: string;
        role?: Role;
        branchId?: number;
      } = {
        name: data.name,
        email: data.email,
      };

      if (data.role !== target.role) {
        payload.role = data.role;
      }

      if (data.branchId !== target.branchId && data.branchId !== null) {
        payload.branchId = data.branchId;
      }

      return apiPatch<StaffMember>(`/admin/users/${target.id}`, payload);
    },

    onSuccess: async (result, variables) => {
      setEditing(null);
      setFormError(null);

      if (
        variables.target !== "new" &&
        variables.target.id === me?.id &&
        variables.target.email !== result.email
      ) {
        useAuthStore.getState().logout();
        return;
      }

      if (variables.target === "new") {
        setStatusFilter("active");
        setSearch("");
        setRole("all");
        setBranchFilter(result.branchId ?? "all");
      }

      setNotice(t("admin.staff.saved"));

      await refresh();
    },

    onError: (error) => {
      setFormError(errorMessage(error));
    },
  });

  // ========================================
  // CONTRASENAS
  // ========================================

  const reset = useMutation({
    mutationFn: ({ id, password }: { id: number; password: string }) =>
      apiPatch<{ ok: boolean }>(`/admin/users/${id}/password`, { password }),

    onSuccess: (_, variables) => {
      setNotice(
        t("admin.staff.passwordUpdated", {
          name: resetting?.name,
        }),
      );

      setResetting(null);
      setFormError(null);

      if (variables.id === me?.id) {
        useAuthStore.getState().logout();
      }
    },

    onError: (error) => {
      setFormError(errorMessage(error));
    },
  });

  // ========================================
  // CICLO DE VIDA
  // ========================================

  const lifecycle = useMutation({
    mutationFn: async ({ member, action }: PendingAction) => {
      const path = `/admin/users/${member.id}`;

      switch (action) {
        case "activate":
          return apiPatch<StaffMember>(path, { active: true });

        case "deactivate":
          return apiPatch<StaffMember>(path, { active: false });

        case "archive":
          return apiPatch<StaffMember>(`${path}/archive`);

        case "restore":
          return apiPatch<StaffMember>(`${path}/restore`);

        case "delete":
          return apiDelete<{
            ok: boolean;
            id: number;
          }>(path);
      }
    },

    onSuccess: async (_, variables) => {
      setPendingAction(null);
      setFormError(null);

      setNotice(
        t(`admin.staff.action.${variables.action}.success`, {
          name: variables.member.name,
        }),
      );

      // Mostrar el estado resultante
      // para facilitar la verificacion.

      if (statusFilter !== "all") {
        switch (variables.action) {
          case "activate":
            setStatusFilter("active");
            break;

          case "deactivate":
          case "restore":
            setStatusFilter("inactive");
            break;

          case "archive":
            setStatusFilter("archived");
            break;
        }
      }

      await refresh();
    },

    onError: (error) => {
      setFormError(errorMessage(error));
    },
  });

  const busy = save.isPending || reset.isPending || lifecycle.isPending;

  // ========================================
  // DATOS E INDICADORES
  // ========================================

  const list = users.data ?? [];

  const branchList = branches.data ?? [];

  const counts = {
    all: list.length,

    active: list.filter((u) => statusOf(u) === "active").length,

    inactive: list.filter((u) => statusOf(u) === "inactive").length,

    archived: list.filter((u) => statusOf(u) === "archived").length,
  };

  const stats = [
    {
      key: "totalStaff",
      value: counts.all,
      color: "bg-blue-600 text-white",
    },

    {
      key: "activeStaff",
      value: counts.active,
      color: "bg-green-700 text-white",
    },

    {
      key: "inactiveStaff",
      value: counts.inactive,
      color: "bg-slate-700 text-white",
    },

    {
      key: "archivedStaff",
      value: counts.archived,
      color: "bg-amber-700 text-white",
    },

    {
      key: "activeBranches",
      value: branchList.filter((b) => b.active).length,
      color: "bg-violet-700 text-white",
    },
  ];

  // ========================================
  // FILTROS
  // ========================================

  const q = search.trim().toLowerCase();

  const shown = list.filter((member) => {
    const matchesRole = role === "all" || member.role === role;

    const matchesBranch =
      branchFilter === "all" || member.branchId === branchFilter;

    const matchesStatus =
      statusFilter === "all" || statusOf(member) === statusFilter;

    const matchesSearch =
      !q ||
      member.name.toLowerCase().includes(q) ||
      member.email.toLowerCase().includes(q) ||
      member.branch?.name.toLowerCase().includes(q);

    return matchesRole && matchesBranch && matchesStatus && matchesSearch;
  });

  // ========================================
  // PERMISOS DE INTERFAZ
  // ========================================

  const canManage = (member: StaffMember): boolean => {
    if (member.id === me?.id) {
      return true;
    }

    if (member.canManageAllBranches) {
      return false;
    }

    if (member.role === "ADMIN" && !isGlobal) {
      return false;
    }

    return isGlobal || member.branchId === me?.branchId;
  };

  const canLifecycle = (member: StaffMember): boolean =>
    canManage(member) && member.id !== me?.id && !member.canManageAllBranches;

  const canDelete = (member: StaffMember): boolean =>
    isGlobal &&
    canLifecycle(member) &&
    statusOf(member) === "inactive" &&
    member.hasHistory === false;

  const askAction = (member: StaffMember, action: StaffAction) => {
    if (busy || !canLifecycle(member)) {
      return;
    }

    if (action === "delete" && !canDelete(member)) {
      return;
    }

    setNotice(null);
    setFormError(null);

    setPendingAction({
      member,
      action,
    });
  };

  const closeModal = () => {
    if (busy) return;

    setEditing(null);
    setResetting(null);
    setPendingAction(null);
    setFormError(null);
  };

  // ========================================
  // CARGA Y ERRORES
  // ========================================

  if (users.isError || branches.isError) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-line bg-surface p-8 text-center"
      >
        <p className="font-semibold text-tone-red">
          {t("admin.staff.loadError")}
        </p>

        <button
          type="button"
          onClick={() => {
            void users.refetch();
            void branches.refetch();
          }}
          className="mt-4 rounded-xl bg-action px-5 py-2 text-sm font-bold text-on-action"
        >
          {t("retry")}
        </button>
      </div>
    );
  }

  if (users.isPending || branches.isPending) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-8 text-center text-muted">
        {t("loading")}
      </div>
    );
  }

  // ========================================
  // INTERFAZ
  // ========================================

  return (
    <div className="min-w-0 space-y-6">
      {/* ENCABEZADO */}

      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-widest text-accent">
            {t("admin.staff.management")}
          </p>

          <h1 className="text-3xl font-bold tracking-tight">
            {t("admin.staff.title")}
          </h1>

          <p className="mt-1 text-sm text-muted">
            {t("admin.staff.lifecycleSummary", {
              total: counts.all,
              active: counts.active,
              inactive: counts.inactive,
              archived: counts.archived,
            })}
          </p>

          <p className="mt-2 text-xs font-semibold text-tone-purple">
            {isGlobal
              ? t("admin.staff.globalAdmin")
              : t("admin.staff.localAdmin")}
          </p>
        </div>

        <button
          type="button"
          disabled={busy || !branchList.some((b) => b.active)}
          onClick={() => {
            setFormError(null);
            setNotice(null);
            setEditing("new");
          }}
          className="min-h-11 rounded-xl bg-action px-5 py-3 text-sm font-bold text-on-action hover:brightness-110 disabled:opacity-50"
        >
          + {t("admin.staff.new")}
        </button>
      </header>

      {/* INDICADORES */}

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-5">
        {stats.map((stat) => (
          <article
            key={stat.key}
            className={`rounded-2xl border border-black/10 p-4 shadow-sm sm:p-5 ${stat.color}`}
          >
            <Icon
              name={stat.key === "activeBranches" ? "pin" : "staff"}
              className="mb-3 size-6 opacity-90"
            />

            <p className="text-3xl font-bold tabular-nums">{stat.value}</p>

            <p className="mt-1 text-xs font-medium sm:text-sm">
              {t(`admin.staff.${stat.key}`)}
            </p>
          </article>
        ))}
      </section>

      {/* ESTABLECIMIENTOS */}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">{t("admin.staff.branches")}</h2>

        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {branchList.map((branch) => {
            const members = list.filter((u) => u.branchId === branch.id);

            const active = members.filter(
              (u) => statusOf(u) === "active",
            ).length;

            const inactive = members.filter(
              (u) => statusOf(u) === "inactive",
            ).length;

            const archived = members.filter(
              (u) => statusOf(u) === "archived",
            ).length;

            const selected = branchFilter === branch.id;

            return (
              <button
                key={branch.id}
                type="button"
                aria-pressed={selected}
                onClick={() => setBranchFilter(selected ? "all" : branch.id)}
                className={`rounded-2xl border p-4 text-left transition ${
                  selected
                    ? "border-blue-600 bg-blue-600 text-white"
                    : "border-line bg-surface text-ink hover:bg-raised"
                }`}
              >
                <div className="flex items-center gap-2">
                  <Icon
                    name="pin"
                    className={`size-5 shrink-0 ${
                      selected ? "text-white" : "text-accent"
                    }`}
                  />

                  <p className="min-w-0 flex-1 font-semibold">{branch.name}</p>

                  {selected && <Icon name="check" className="size-4" />}
                </div>

                <p className="mt-3 text-3xl font-bold">{members.length}</p>

                <p
                  className={`mt-1 text-xs ${
                    selected ? "text-white/90" : "text-muted"
                  }`}
                >
                  {t("admin.staff.branchLifecycleSummary", {
                    active,
                    inactive,
                    archived,
                  })}
                </p>

                {!branch.active && (
                  <p className="mt-2 text-xs font-semibold">
                    {t("admin.staff.inactive")}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* FILTROS */}

      <section className="space-y-4 rounded-2xl border border-line bg-surface p-4">
        {/* ESTADOS PRINCIPALES */}

        <div
          aria-label={t("admin.staff.allStatuses")}
          className="grid grid-cols-2 gap-2 lg:grid-cols-4"
        >
          {STATUS_FILTERS.map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={statusFilter === status}
              onClick={() => setStatusFilter(status)}
              className={`flex min-h-11 items-center justify-between gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition ${
                statusFilter === status
                  ? "border-accent bg-action text-on-action"
                  : "border-line bg-canvas text-muted hover:bg-raised"
              }`}
            >
              <span>{t(`admin.staff.filter.${status}`)}</span>

              <span className="rounded-md bg-black/10 px-2 py-0.5 text-xs tabular-nums">
                {counts[status]}
              </span>
            </button>
          ))}
        </div>

        {/* BUSQUEDA */}

        <div className="flex min-h-12 items-center gap-3 rounded-xl border border-line bg-canvas px-3">
          <Icon name="search" className="size-5 text-muted" />

          <input
            value={search}
            aria-label={t("admin.staff.search")}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("admin.staff.search")}
            className="w-full min-w-0 bg-transparent text-sm text-ink outline-none placeholder:text-muted"
          />
        </div>

        {/* SEDE Y ROL */}

        <div className="grid gap-2 sm:grid-cols-2">
          <select
            className={selectCls}
            aria-label={t("admin.staff.branch")}
            value={branchFilter}
            onChange={(event) =>
              setBranchFilter(
                event.target.value === "all"
                  ? "all"
                  : Number(event.target.value),
              )
            }
          >
            <option value="all">{t("admin.staff.allBranches")}</option>

            {branchList.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>

          <select
            className={selectCls}
            aria-label={t("admin.staff.role")}
            value={role}
            onChange={(event) => setRole(event.target.value as Role | "all")}
          >
            <option value="all">{t("admin.staff.allRoles")}</option>

            {ROLES.map((r) => (
              <option key={r} value={r}>
                {t(`roles.${r}`)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted">
            {t("admin.staff.results", {
              shown: shown.length,
              total: counts[statusFilter],
            })}
          </p>

          <button
            type="button"
            onClick={() => {
              setSearch("");
              setRole("all");
              setBranchFilter("all");
              setStatusFilter("active");
            }}
            className="text-xs font-semibold text-accent hover:underline"
          >
            {t("admin.staff.clearFilters")}
          </button>
        </div>
      </section>

      {/* NOTIFICACIONES */}

      {notice && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl bg-emerald-500/10 p-3 text-sm text-tone-green"
        >
          <span>{notice}</span>

          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label={t("admin.staff.dismiss")}
            className="shrink-0 px-2 text-xl"
          >
            ×
          </button>
        </div>
      )}

      {/* LISTADO VACIO */}

      {shown.length === 0 && (
        <div className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center">
          <Icon name="staff" className="mx-auto mb-3 size-8 text-muted" />

          <p className="font-semibold text-ink">
            {t(`admin.staff.emptyState.${statusFilter}`)}
          </p>
        </div>
      )}

      {/* TARJETAS */}

      <section className="grid gap-3 xl:grid-cols-2">
        {shown.map((member) => {
          const status = statusOf(member);

          const isSelf = member.id === me?.id;

          const editable = canManage(member);

          const lifecycleAllowed = canLifecycle(member);

          return (
            <article
              key={member.id}
              className={`min-w-0 space-y-4 rounded-2xl border bg-surface p-4 sm:p-5 ${
                status === "archived" ? "border-amber-500/30" : "border-line"
              }`}
            >
              {/* IDENTIFICACION */}

              <div className="flex items-start gap-3">
                <div className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-raised text-xl font-bold text-accent">
                  {member.name.charAt(0).toUpperCase()}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="break-words font-semibold">
                    {member.name}

                    {isSelf && (
                      <span className="ml-2 text-xs text-muted">
                        ({t("admin.staff.you")})
                      </span>
                    )}
                  </p>

                  <p className="break-all text-xs text-muted">{member.email}</p>

                  <span
                    className={`mt-2 inline-block rounded-md px-2.5 py-1 text-xs font-bold ${ROLE_BADGE[member.role]}`}
                  >
                    {member.role === "ADMIN"
                      ? member.canManageAllBranches
                        ? t("admin.staff.globalAdmin")
                        : t("admin.staff.localAdmin")
                      : t(`roles.${member.role}`)}
                  </span>
                </div>

                <span
                  className={`shrink-0 rounded-md px-2 py-1 text-xs font-semibold ${STATUS_BADGE[status]}`}
                >
                  {t(`admin.staff.${status}`)}
                </span>
              </div>

              {/* SEDE */}

              <div className="flex items-center gap-2 rounded-lg bg-canvas p-3">
                <Icon name="pin" className="size-4 shrink-0 text-accent" />

                <span className="text-sm font-medium">
                  {member.branch?.name ?? t("admin.staff.unassigned")}
                </span>
              </div>

              {/* INFORMACION DE ARCHIVADO */}

              {member.archivedAt && (
                <p className="rounded-lg bg-amber-500/10 p-3 text-xs text-tone-amber">
                  {t("admin.staff.archivedOn", {
                    date: new Date(member.archivedAt).toLocaleDateString(
                      i18n.language,
                    ),
                  })}
                </p>
              )}

              {/* PROTECCION DEL HISTORIAL */}

              {status === "inactive" &&
                isGlobal &&
                lifecycleAllowed &&
                member.hasHistory && (
                  <p className="rounded-lg bg-amber-500/10 p-3 text-xs leading-relaxed text-tone-amber">
                    {t("admin.staff.historyProtected")}
                  </p>
                )}

              {/* ACCIONES */}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                {/* EMPLEADO ARCHIVADO */}

                {status === "archived" ? (
                  <>
                    <p className="text-xs font-medium text-muted">
                      {t("admin.staff.archiveProtected")}
                    </p>

                    {lifecycleAllowed && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => askAction(member, "restore")}
                        className="rounded-lg bg-blue-600 px-3 py-2 text-xs font-bold text-white hover:brightness-110 disabled:opacity-40"
                      >
                        {t("admin.staff.action.restore.button")}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    {/* INTERRUPTOR DE ESTADO */}

                    <button
                      type="button"
                      role="switch"
                      aria-checked={member.active}
                      aria-label={t(
                        member.active
                          ? "admin.staff.action.deactivate.button"
                          : "admin.staff.action.activate.button",
                      )}
                      disabled={busy || !lifecycleAllowed}
                      title={isSelf ? t("admin.staff.selfLocked") : undefined}
                      onClick={() =>
                        askAction(
                          member,
                          member.active ? "deactivate" : "activate",
                        )
                      }
                      className={`relative h-6 w-11 shrink-0 rounded-full transition disabled:opacity-40 ${
                        member.active ? "bg-emerald-600" : "bg-slate-500"
                      }`}
                    >
                      <span
                        className={`absolute left-0.5 top-0.5 size-5 rounded-full bg-white transition-transform ${
                          member.active ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>

                    <div className="flex flex-wrap gap-2">
                      {/* EDITAR */}

                      <button
                        type="button"
                        disabled={busy || !editable}
                        onClick={() => {
                          setFormError(null);
                          setNotice(null);
                          setEditing(member);
                        }}
                        className={buttonCls}
                      >
                        {t("admin.staff.edit")}
                      </button>

                      {/* CONTRASENA */}

                      <button
                        type="button"
                        disabled={busy || !editable}
                        onClick={() => {
                          setFormError(null);
                          setNotice(null);
                          setResetting(member);
                        }}
                        className="rounded-lg bg-amber-500/15 px-3 py-2 text-xs font-semibold text-tone-amber hover:bg-amber-500/25 disabled:opacity-40"
                      >
                        {t("admin.staff.resetPassword")}
                      </button>

                      {/* ARCHIVAR */}

                      {status === "inactive" && lifecycleAllowed && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => askAction(member, "archive")}
                          className="rounded-lg bg-amber-700 px-3 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-40"
                        >
                          {t("admin.staff.action.archive.button")}
                        </button>
                      )}

                      {/* ELIMINAR */}

                      {canDelete(member) && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => askAction(member, "delete")}
                          className="rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white hover:brightness-110 disabled:opacity-40"
                        >
                          {t("admin.staff.delete")}
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {/* FORMULARIO */}

      {editing && (
        <StaffFormModal
          key={editing === "new" ? "new" : editing.id}
          member={editing === "new" ? null : editing}
          branches={branchList}
          defaultBranchId={
            typeof branchFilter === "number"
              ? branchFilter
              : (me?.branchId ?? null)
          }
          canManageAllBranches={isGlobal}
          isSelf={editing !== "new" && editing.id === me?.id}
          saving={save.isPending}
          error={formError}
          onSave={(data) =>
            save.mutate({
              data,
              target: editing,
            })
          }
          onClose={closeModal}
        />
      )}

      {/* RESTABLECER CONTRASENA */}

      {resetting && (
        <PasswordModal
          key={resetting.id}
          member={resetting}
          saving={reset.isPending}
          error={formError}
          onSave={(password) =>
            reset.mutate({
              id: resetting.id,
              password,
            })
          }
          onClose={closeModal}
        />
      )}

      {/* MODAL DE CICLO DE VIDA */}

      {pendingAction && (
        <StaffActionModal
          key={`${pendingAction.member.id}-${pendingAction.action}`}
          member={pendingAction.member}
          action={pendingAction.action}
          saving={lifecycle.isPending}
          error={formError}
          onConfirm={() => lifecycle.mutate(pendingAction)}
          onClose={closeModal}
        />
      )}
    </div>
  );
}
