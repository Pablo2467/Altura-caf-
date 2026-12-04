import { useState } from "react";

import type { FormEvent } from "react";

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { apiPatch } from "../../services/api";

import { useAuthStore } from "../../stores/authStore";

import { useStaffBranding } from "../../hooks/useStaffBranding";

import { useBrandingText } from "../../i18n/brandingTranslations";

import {
  brandingStyle,
  DEFAULT_BRAND_COLOR,
  readableText,
  safeColor,
} from "../../utils/branding";

import { BRAND_ICONS } from "../../types/branding";

import type {
  Branding,
  BrandingInput,
  BrandIdentity,
} from "../../types/branding";

import Brand from "../../components/Brand";

import BrandMark from "../../components/BrandMark";

import Icon from "../../components/Icon";

// ========================================
// CONFIGURACION VISUAL
// ========================================

const COLORS = [
  "#e5b577",
  "#15803d",
  "#2563eb",
  "#9333ea",
  "#be123c",
  "#0891b2",
  "#ea580c",
  "#18181b",
];

const inputClass =
  "min-h-12 w-full rounded-xl border border-line bg-canvas px-4 py-3 text-sm text-ink outline-none focus:border-accent";

// ========================================
// CONVERTIR CONFIGURACION EN FORMULARIO
// ========================================

function toDraft(branding: Branding): BrandingInput {
  return {
    name: branding.name,
    logoUrl: branding.logoUrl,
    primaryColor: branding.primaryColor,
    sloganEs: branding.sloganEs,
    sloganEn: branding.sloganEn,
    fallbackIcon: branding.fallbackIcon ?? "store",
  };
}

// ========================================
// VALIDAR URL DEL LOGOTIPO
// ========================================

function validLogo(value: string | null): boolean {
  if (!value?.trim()) {
    return true;
  }

  try {
    const url = new URL(value.trim());

    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      url.href.length <= 2048
    );
  } catch {
    return false;
  }
}

// ========================================
// EDITOR DE IDENTIDAD EMPRESARIAL
// ========================================

function BrandingEditor({ initial }: { initial: Branding }) {
  const { s, english } = useBrandingText();

  const queryClient = useQueryClient();

  const user = useAuthStore((state) => state.user);

  const token = useAuthStore((state) => state.token);

  // ======================================
  // ESTADO DEL FORMULARIO
  // ======================================

  const [draft, setDraft] = useState<BrandingInput>(() => toDraft(initial));

  const [message, setMessage] = useState<"saved" | "error" | "invalid" | null>(
    null,
  );

  const previewColor = safeColor(draft.primaryColor);

  const changed = JSON.stringify(draft) !== JSON.stringify(toDraft(initial));

  const slogan = english ? draft.sloganEn : draft.sloganEs;

  // ======================================
  // IDENTIDAD DE LA VISTA PREVIA
  // ======================================

  const previewBranding: BrandIdentity = {
    name: draft.name,

    logoUrl: validLogo(draft.logoUrl) ? draft.logoUrl?.trim() || null : null,

    fallbackIcon: draft.fallbackIcon,
  };

  // ======================================
  // ACTUALIZAR FORMULARIO
  // ======================================

  function update<K extends keyof BrandingInput>(
    field: K,
    value: BrandingInput[K],
  ) {
    setDraft((previous) => ({
      ...previous,
      [field]: value,
    }));

    setMessage(null);
  }

  // ======================================
  // GUARDAR CONFIGURACION
  // ======================================

  const save = useMutation({
    mutationFn: async (data: BrandingInput) => {
      const current = useAuthStore.getState();

      // Verificar que la sesion no haya cambiado.

      if (
        !token ||
        current.token !== token ||
        current.user?.id !== user?.id ||
        current.user?.organizationId !== initial.id
      ) {
        throw new Error("Session changed");
      }

      return apiPatch<Branding>("/organizations/current/branding", data);
    },

    onSuccess: async (data) => {
      const key = ["staff-branding", initial.id, user?.id];

      await queryClient.cancelQueries({
        queryKey: key,
        exact: true,
      });

      const current = useAuthStore.getState();

      // No reutilizar resultados pertenecientes
      // a una sesion empresarial anterior.

      if (
        !token ||
        current.token !== token ||
        current.user?.id !== user?.id ||
        current.user?.organizationId !== initial.id
      ) {
        return;
      }

      // Comprobar la identidad empresarial.

      if (data.id !== initial.id) {
        setMessage("error");
        return;
      }

      // Actualizar la cache de la organizacion.

      queryClient.setQueryData(key, data);

      // Actualizar formulario y mensaje.

      setDraft(toDraft(data));

      setMessage("saved");
    },

    onError: () => {
      setMessage("error");
    },
  });

  // ======================================
  // VALIDAR Y ENVIAR FORMULARIO
  // ======================================

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (save.isPending || !changed) {
      return;
    }

    const name = draft.name.trim();

    const validIcon = BRAND_ICONS.includes(draft.fallbackIcon);

    if (
      name.length < 2 ||
      name.length > 80 ||
      !/^#[0-9a-fA-F]{6}$/.test(draft.primaryColor) ||
      !validLogo(draft.logoUrl) ||
      !validIcon ||
      (draft.sloganEs?.length ?? 0) > 160 ||
      (draft.sloganEn?.length ?? 0) > 160
    ) {
      setMessage("invalid");
      return;
    }

    setMessage(null);

    save.mutate({
      name,

      logoUrl: draft.logoUrl?.trim() || null,

      primaryColor: draft.primaryColor.toLowerCase(),

      sloganEs: draft.sloganEs?.trim() || null,

      sloganEn: draft.sloganEn?.trim() || null,

      fallbackIcon: draft.fallbackIcon,
    });
  }

  // ======================================
  // INTERFAZ DEL EDITOR
  // ======================================

  return (
    <div className="grid min-w-0 gap-6 xl:grid-cols-2">
      {/* ==================================
          PANEL DE CONFIGURACION
          ================================== */}

      <form
        onSubmit={submit}
        className="min-w-0 space-y-5 rounded-2xl border border-line bg-surface p-5 sm:p-6"
      >
        <fieldset disabled={save.isPending} className="min-w-0 space-y-5">
          {/* NOMBRE COMERCIAL */}

          <label className="block space-y-2">
            <span className="text-sm font-semibold">{s.name}</span>

            <input
              required
              minLength={2}
              maxLength={80}
              value={draft.name}
              onChange={(event) => update("name", event.target.value)}
              className={inputClass}
            />
          </label>

          {/* URL DEL LOGOTIPO */}

          <label className="block space-y-2">
            <span className="text-sm font-semibold">{s.logo}</span>

            <input
              type="url"
              maxLength={2048}
              placeholder="https://example.com/logo.png"
              value={draft.logoUrl ?? ""}
              onChange={(event) =>
                update("logoUrl", event.target.value || null)
              }
              className={inputClass}
            />

            <span className="block text-xs text-muted">{s.logoHint}</span>
          </label>

          {/* ==================================
              SELECTOR DE ICONOS EMPRESARIALES
              ================================== */}

          <div className="space-y-3">
            <p className="text-sm font-semibold">{s.businessIcon}</p>

            <p className="text-xs leading-relaxed text-muted">
              {s.businessIconHint}
            </p>

            <div
              className="kg-brand-scope grid grid-cols-2 gap-2 sm:grid-cols-4"
              style={brandingStyle(previewColor)}
            >
              {BRAND_ICONS.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  title={s.icons[icon]}
                  aria-pressed={draft.fallbackIcon === icon}
                  onClick={() => update("fallbackIcon", icon)}
                  className={`relative flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border p-3 transition ${
                    draft.fallbackIcon === icon
                      ? "border-accent bg-raised"
                      : "border-line bg-canvas hover:bg-raised"
                  }`}
                >
                  <BrandMark
                    branding={{
                      name: s.icons[icon],
                      logoUrl: null,
                      fallbackIcon: icon,
                    }}
                    className="size-10"
                  />

                  <span className="text-center text-xs font-semibold">
                    {s.icons[icon]}
                  </span>

                  {draft.fallbackIcon === icon && (
                    <Icon
                      name="check"
                      className="absolute right-2 top-2 size-4 text-accent"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* ==================================
              SELECTOR DE COLOR PRINCIPAL
              ================================== */}

          <div className="space-y-3">
            <p className="text-sm font-semibold">{s.color}</p>

            <div className="flex items-center gap-3">
              <input
                type="color"
                aria-label={s.color}
                value={previewColor}
                onChange={(event) => update("primaryColor", event.target.value)}
                className="h-12 w-16 shrink-0 rounded-xl border border-line bg-canvas p-1"
              />

              <input
                required
                aria-label={s.color}
                maxLength={7}
                pattern="#[0-9a-fA-F]{6}"
                value={draft.primaryColor}
                onChange={(event) => update("primaryColor", event.target.value)}
                className={inputClass}
              />
            </div>

            {/* COLORES PREDEFINIDOS */}

            <p className="text-xs text-muted">{s.presets}</p>

            <div className="flex flex-wrap gap-2">
              {COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  title={color}
                  aria-label={color}
                  aria-pressed={previewColor === color}
                  onClick={() => update("primaryColor", color)}
                  className="grid size-11 place-items-center rounded-xl border border-line transition hover:scale-105"
                  style={{
                    backgroundColor: color,
                    color: readableText(color),
                  }}
                >
                  {previewColor === color && (
                    <Icon name="check" className="size-5" />
                  )}
                </button>
              ))}
            </div>

            {/* RESTAURAR COLOR */}

            <button
              type="button"
              onClick={() => update("primaryColor", DEFAULT_BRAND_COLOR)}
              className="text-xs font-semibold text-accent hover:underline"
            >
              {s.resetColor}
            </button>
          </div>

          {/* ==================================
              ESLOGAN EN ESPANOL
              ================================== */}

          <label className="block space-y-2">
            <span className="text-sm font-semibold">{s.sloganEs}</span>

            <textarea
              rows={3}
              maxLength={160}
              value={draft.sloganEs ?? ""}
              onChange={(event) =>
                update("sloganEs", event.target.value || null)
              }
              className={inputClass}
            />

            <span className="block text-right text-xs text-muted">
              {(draft.sloganEs ?? "").length}/160
            </span>
          </label>

          {/* ==================================
              ESLOGAN EN INGLES
              ================================== */}

          <label className="block space-y-2">
            <span className="text-sm font-semibold">{s.sloganEn}</span>

            <textarea
              rows={3}
              maxLength={160}
              value={draft.sloganEn ?? ""}
              onChange={(event) =>
                update("sloganEn", event.target.value || null)
              }
              className={inputClass}
            />

            <span className="block text-right text-xs text-muted">
              {(draft.sloganEn ?? "").length}/160
            </span>
          </label>
        </fieldset>

        {/* ==================================
            MENSAJES DE RESULTADO
            ================================== */}

        {message && (
          <p
            role={message === "saved" ? "status" : "alert"}
            className={`rounded-xl p-3 text-sm font-semibold ${
              message === "saved"
                ? "bg-emerald-500/10 text-tone-green"
                : "bg-red-500/10 text-tone-red"
            }`}
          >
            {message === "saved"
              ? s.saved
              : message === "invalid"
                ? s.invalid
                : s.error}
          </p>
        )}

        {/* ==================================
            GUARDAR CONFIGURACION
            ================================== */}

        <button
          type="submit"
          disabled={save.isPending || !changed}
          className="min-h-12 w-full rounded-xl bg-action px-5 font-bold text-on-action transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {save.isPending ? s.saving : s.save}
        </button>

        {/* ==================================
            DESCARTAR CAMBIOS
            ================================== */}

        <button
          type="button"
          disabled={save.isPending || !changed}
          onClick={() => {
            setDraft(toDraft(initial));
            setMessage(null);
          }}
          className="min-h-11 w-full rounded-xl border border-line text-sm font-semibold transition hover:bg-raised disabled:cursor-not-allowed disabled:opacity-50"
        >
          {s.discard}
        </button>
      </form>

      {/* ====================================
          VISTA PREVIA EN TIEMPO REAL
          ==================================== */}

      <section className="min-w-0 self-start space-y-5 rounded-2xl border border-line bg-surface p-5 sm:p-6 xl:sticky xl:top-5">
        <h2 className="text-xl font-black">{s.preview}</h2>

        <div
          className="kg-brand-scope space-y-4 rounded-2xl border border-line bg-canvas p-4"
          style={brandingStyle(previewColor)}
        >
          {/* ==================================
              ENCABEZADO EMPRESARIAL
              ================================== */}

          <Brand branding={previewBranding} />

          {/* ==================================
              HERO COMERCIAL DINAMICO
              ================================== */}

          <div className="space-y-4 overflow-hidden rounded-2xl bg-action p-6 text-on-action sm:p-7">
            {/* LOGOTIPO O ICONO EMPRESARIAL */}

            <BrandMark
              branding={previewBranding}
              className="size-20 border border-current/20"
            />

            {/* NOMBRE COMERCIAL */}

            <h3 className="break-words text-3xl font-black tracking-tight sm:text-4xl">
              {draft.name.trim() || "Kodelia Gastro"}
            </h3>

            {/* ESLOGAN DINAMICO */}

            {slogan && (
              <p className="break-words text-sm leading-relaxed opacity-90">
                {slogan}
              </p>
            )}
          </div>

          {/* ==================================
              BOTONES DE EJEMPLO
              ================================== */}

          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-action p-3 text-center text-sm font-bold text-on-action">
              {s.menu}
            </div>

            <div className="rounded-xl border border-line bg-surface p-3 text-center text-sm font-bold">
              {s.order}
            </div>
          </div>

          {/* ==================================
              PRODUCTO DE EJEMPLO
              ================================== */}

          <div className="flex items-center gap-3 rounded-xl border border-line bg-surface p-4">
            {/* ICONO SEGUN EL TIPO DE NEGOCIO */}

            <BrandMark
              branding={{
                name: draft.name,
                logoUrl: null,
                fallbackIcon: draft.fallbackIcon,
              }}
              className="size-12"
            />

            {/* INFORMACION DEL PRODUCTO */}

            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold">{s.exampleProduct}</p>

              <p className="text-sm font-bold text-accent">$8.500</p>
            </div>
          </div>

          {/* ==================================
              IDENTIFICACION DE LA PLATAFORMA
              ================================== */}

          <p className="text-center text-xs text-muted">
            Powered by Kodelia Gastro
          </p>
        </div>

        {/* ==================================
            COLORES OPERATIVOS INDEPENDIENTES
            ================================== */}

        <div className="grid grid-cols-4 gap-2">
          {["#16a34a", "#f59e0b", "#2563eb", "#9333ea"].map((color) => (
            <div
              key={color}
              className="h-2 rounded-full"
              style={{
                backgroundColor: color,
              }}
            />
          ))}
        </div>

        <p className="text-xs leading-relaxed text-muted">{s.note}</p>
      </section>
    </div>
  );
}

// ========================================
// PAGINA PRINCIPAL DE BRANDING
// ========================================

export default function AdminBranding() {
  const { s } = useBrandingText();

  const user = useAuthStore((state) => state.user);

  const branding = useStaffBranding();

  // ======================================
  // VERIFICAR PERMISOS ADMINISTRATIVOS
  // ======================================

  if (!user || user.role !== "ADMIN" || user.canManageAllBranches !== true) {
    return (
      <p
        role="alert"
        className="rounded-xl border border-line p-5 text-tone-red"
      >
        {s.forbidden}
      </p>
    );
  }

  // ======================================
  // ESTADO DE CARGA
  // ======================================

  if (branding.isPending) {
    return <p className="p-5 text-muted">{s.loading}</p>;
  }

  // ======================================
  // MANEJO DE ERRORES
  // ======================================

  if (branding.isError || !branding.data) {
    return (
      <div className="space-y-3 rounded-xl border border-line bg-surface p-5">
        <p className="text-tone-red">{s.error}</p>

        <button
          type="button"
          onClick={() => void branding.refetch()}
          className="rounded-xl bg-action px-4 py-2 font-bold text-on-action"
        >
          {s.retry}
        </button>
      </div>
    );
  }

  // ======================================
  // VERIFICACION EMPRESARIAL
  // ======================================

  if (branding.data.id !== user.organizationId) {
    return (
      <p
        role="alert"
        className="rounded-xl border border-line p-5 text-tone-red"
      >
        {s.error}
      </p>
    );
  }

  // ======================================
  // RENDER PRINCIPAL
  // ======================================

  return (
    <div className="min-w-0 space-y-6">
      <header className="kg-header">
        <p className="kg-eyebrow">{s.eyebrow}</p>

        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">
          {s.title}
        </h1>

        <p className="mt-2 text-sm text-muted">{s.description}</p>
      </header>

      <BrandingEditor
        key={`${branding.data.id}-${user.id}`}
        initial={branding.data}
      />
    </div>
  );
}
