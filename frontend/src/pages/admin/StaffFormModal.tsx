import { useState } from "react";

import type { FormEvent, ReactNode } from "react";

import { useTranslation } from "react-i18next";

import type { Role, StaffMember, StaffBranch } from "../../types";

import { generatePassword } from "../../utils/password";
import Icon from "../../components/Icon";

// =========================================
// TIPOS
// =========================================

export interface StaffPayload {
  name: string;
  email: string;
  role: Role;
  password: string;
  branchId: number | null;
}

interface Props {
  member: StaffMember | null;
  branches: StaffBranch[];
  defaultBranchId: number | null;
  canManageAllBranches: boolean;
  isSelf: boolean;
  saving: boolean;
  error: string | null;
  onSave: (data: StaffPayload) => void;
  onClose: () => void;
}

// =========================================
// ESTILOS
// =========================================

const inputCls =
  "w-full rounded-xl border border-line bg-canvas px-3 py-3 text-ink outline-none placeholder:text-muted focus:border-accent disabled:opacity-50";

const ROLE_STYLES: Record<Role, string> = {
  WAITER: "bg-blue-600 text-white border-blue-600",
  BARISTA: "bg-amber-400 text-amber-950 border-amber-400",
  ADMIN: "bg-violet-700 text-white border-violet-700",
};

const ALL_ROLES: Role[] = ["WAITER", "BARISTA", "ADMIN"];

// =========================================
// COMPONENTE FIELD
// =========================================

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted">
        {label}
      </span>

      {children}
    </label>
  );
}

// =========================================
// FORMULARIO
// =========================================

export default function StaffFormModal({
  member,
  branches,
  defaultBranchId,
  canManageAllBranches,
  isSelf,
  saving,
  error,
  onSave,
  onClose,
}: Props) {
  const { t } = useTranslation();

  const [form, setForm] = useState({
    name: member?.name ?? "",
    email: member?.email ?? "",
    role: (member?.role ?? "WAITER") as Role,
    password: "",

    branchId: member
      ? member.branchId
      : (branches.find((b) => b.id === defaultBranchId && b.active)?.id ??
        branches.find((b) => b.active)?.id ??
        null),
  });

  const [localError, setLocalError] = useState<string | null>(null);

  const [showPassword, setShowPassword] = useState(false);

  const roleLocked = isSelf || !!member?.active;

  const branchLocked =
    !!member && (isSelf || member.active || !canManageAllBranches);

  const roles = canManageAllBranches
    ? ALL_ROLES
    : ALL_ROLES.filter((r) => r !== "ADMIN" || member?.role === "ADMIN");

  // =========================================
  // VALIDACION
  // =========================================

  const submit = (event: FormEvent) => {
    event.preventDefault();

    if (saving) return;

    const name = form.name.trim();
    const email = form.email.trim().toLowerCase();

    const emailOk = /^\S+@\S+\.\S+$/.test(email);

    if (!name || name.length > 60 || !emailOk || email.length > 120) {
      setLocalError(t("admin.staff.invalid"));
      return;
    }

    if (
      !member &&
      (form.password.length < 8 ||
        new TextEncoder().encode(form.password).length > 72)
    ) {
      setLocalError(t("admin.staff.passwordLength"));
      return;
    }

    const branchChanged = !member || form.branchId !== member.branchId;

    if (
      branchChanged &&
      !branches.some((b) => b.id === form.branchId && b.active)
    ) {
      setLocalError(t("admin.staff.branchRequired"));
      return;
    }

    setLocalError(null);

    onSave({
      name,
      email,
      role: form.role,
      password: form.password,
      branchId: form.branchId,
    });
  };

  // =========================================
  // INTERFAZ
  // =========================================

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center"
      onClick={() => {
        if (!saving) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="staff-form-title"
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[94dvh] w-full max-w-lg space-y-5 overflow-y-auto rounded-3xl border border-line bg-surface p-5 shadow-2xl sm:p-7"
      >
        <div>
          <p className="mb-1 text-xs font-bold uppercase tracking-widest text-accent">
            Kodelia Gastro
          </p>

          <h2
            id="staff-form-title"
            className="text-2xl font-bold tracking-tight"
          >
            {member ? t("admin.staff.editTitle") : t("admin.staff.newTitle")}
          </h2>
        </div>

        <Field label={t("admin.staff.name")}>
          <input
            required
            autoFocus
            maxLength={60}
            disabled={saving}
            className={inputCls}
            value={form.name}
            onChange={(e) =>
              setForm({
                ...form,
                name: e.target.value,
              })
            }
          />
        </Field>

        <Field label={t("admin.staff.email")}>
          <input
            required
            type="email"
            maxLength={120}
            disabled={saving}
            className={inputCls}
            value={form.email}
            onChange={(e) =>
              setForm({
                ...form,
                email: e.target.value,
              })
            }
          />
        </Field>

        {/* SELECCION DE ROL */}

        <fieldset disabled={saving || roleLocked} className="space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wide text-muted">
            {t("admin.staff.role")}
          </legend>

          <div className="grid grid-cols-3 gap-2">
            {roles.map((role) => (
              <button
                key={role}
                type="button"
                aria-pressed={form.role === role}
                onClick={() =>
                  setForm({
                    ...form,
                    role,
                  })
                }
                className={`flex min-h-20 flex-col items-center justify-center gap-2 rounded-xl border p-2 text-xs font-bold transition sm:text-sm ${
                  form.role === role
                    ? ROLE_STYLES[role]
                    : "border-line bg-canvas text-muted hover:bg-raised"
                }`}
              >
                <Icon
                  name={
                    role === "BARISTA"
                      ? "coffee"
                      : role === "ADMIN"
                        ? "dashboard"
                        : "staff"
                  }
                  className="size-6"
                />

                {t(`roles.${role}`)}
              </button>
            ))}
          </div>
        </fieldset>

        {roleLocked && (
          <p className="text-xs text-muted">
            {isSelf
              ? t("admin.staff.roleLocked")
              : t("admin.staff.deactivateToEdit")}
          </p>
        )}

        {/* SELECCION DE SEDE */}

        <fieldset disabled={saving || branchLocked} className="space-y-2">
          <legend className="text-xs font-semibold uppercase tracking-wide text-muted">
            {t("admin.staff.branch")}
          </legend>

          {branches.map((branch) => {
            const selected = form.branchId === branch.id;

            return (
              <button
                key={branch.id}
                type="button"
                disabled={!branch.active}
                aria-pressed={selected}
                onClick={() =>
                  setForm({
                    ...form,
                    branchId: branch.id,
                  })
                }
                className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition disabled:cursor-not-allowed ${
                  selected
                    ? "border-emerald-700 bg-emerald-700 text-white"
                    : "border-line bg-canvas text-ink hover:bg-raised"
                }`}
              >
                <Icon name="pin" className="size-5 shrink-0" />

                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{branch.name}</p>

                  {!branch.active && (
                    <p className="text-xs opacity-80">
                      {t("admin.staff.inactive")}
                    </p>
                  )}
                </div>

                {selected && <Icon name="check" className="size-5" />}
              </button>
            );
          })}

          {branches.length === 0 && (
            <p className="text-sm text-tone-red">
              {t("admin.staff.noBranches")}
            </p>
          )}
        </fieldset>

        {branchLocked && (
          <p className="text-xs text-muted">
            {!canManageAllBranches || isSelf
              ? t("admin.staff.branchLocked")
              : t("admin.staff.deactivateToEdit")}
          </p>
        )}

        {/* CONTRASENA */}

        {!member && (
          <div className="space-y-2">
            <Field label={t("admin.staff.password")}>
              <input
                required
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                disabled={saving}
                className={inputCls}
                value={form.password}
                placeholder={t("admin.staff.passwordHint")}
                onChange={(e) =>
                  setForm({
                    ...form,
                    password: e.target.value,
                  })
                }
              />
            </Field>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setForm({
                    ...form,
                    password: generatePassword(),
                  });

                  setShowPassword(true);
                }}
                className="rounded-lg bg-raised px-3 py-2 text-xs font-semibold text-ink"
              >
                {t("admin.staff.generate")}
              </button>

              <button
                type="button"
                disabled={saving}
                onClick={() => setShowPassword(!showPassword)}
                className="rounded-lg border border-line px-3 py-2 text-xs text-muted"
              >
                {showPassword
                  ? t("admin.staff.hidePassword")
                  : t("admin.staff.showPassword")}
              </button>
            </div>
          </div>
        )}

        {/* ERRORES */}

        {(localError || error) && (
          <p
            role="alert"
            className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-tone-red"
          >
            {localError ?? error}
          </p>
        )}

        {/* ACCIONES */}

        <div className="flex justify-end gap-2 border-t border-line pt-4">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="rounded-xl border border-line px-5 py-3 text-sm font-semibold text-muted hover:bg-raised"
          >
            {t("admin.staff.cancel")}
          </button>

          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-action px-6 py-3 text-sm font-bold text-on-action hover:brightness-110 disabled:opacity-50"
          >
            {saving ? t("admin.staff.saving") : t("admin.staff.save")}
          </button>
        </div>
      </form>
    </div>
  );
}
