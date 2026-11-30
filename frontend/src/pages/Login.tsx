import { useState } from "react";
import type { FormEvent } from "react";

import { Link, Navigate, useNavigate } from "react-router-dom";

import { useTranslation } from "react-i18next";

import { apiPost, ApiError } from "../services/api";
import { useAuthStore } from "../stores/authStore";

import { homeByRole } from "../utils/roles";
import type { LoginResponse } from "../types";

import LanguageSwitcher from "../components/LanguageSwitcher";
import ThemeSwitcher from "../components/ThemeSwitcher";
import Brand from "../components/Brand";

export default function Login() {
  const { t } = useTranslation();

  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const setSession = useAuthStore((s) => s.setSession);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);

  if (user) {
    return <Navigate to={homeByRole[user.role]} replace />;
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();

    setError(null);
    setLoading(true);

    try {
      const data = await apiPost<LoginResponse>("/auth/login", {
        email,
        password,
      });

      setSession(data.accessToken, data.user);

      navigate(homeByRole[data.user.role], {
        replace: true,
      });
    } catch (err) {
      setError(
        err instanceof ApiError && (err.status === 401 || err.status === 400)
          ? t("login.invalid")
          : t("login.serverError"),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-canvas p-4 text-ink sm:p-8">
      {/* Encabezado */}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Brand />

        <div className="flex gap-2">
          <ThemeSwitcher />
          <LanguageSwitcher />
        </div>
      </div>

      {/* Formulario */}

      <div className="flex flex-1 items-center justify-center py-8">
        <form
          onSubmit={handleSubmit}
          className="w-full max-w-md space-y-5 rounded-3xl border border-line bg-surface p-6 sm:p-8"
        >
          <div className="text-center">
            <p className="text-xs font-semibold tracking-widest text-muted">
              KODELIA GASTRO
            </p>

            <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink">
              {t("login.title")}
            </h1>

            <p className="mt-1 text-sm text-muted">{t("login.subtitle")}</p>
          </div>

          {/* Correo */}

          <label className="block text-sm">
            <span className="mb-1 block text-muted">{t("login.email")}</span>

            <input
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-line bg-raised px-4 py-2.5 min-h-12 focus:border-accent"
            />
          </label>

          {/* Contraseña */}

          <label className="block text-sm">
            <span className="mb-1 block text-muted">{t("login.password")}</span>

            <input
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-xl border border-line bg-raised px-4 py-2.5 min-h-12 focus:border-accent"
            />
          </label>

          {error && (
            <p className="rounded-xl bg-red-500/10 px-3 py-2 text-sm text-tone-red">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="min-h-12 w-full rounded-xl bg-action py-2.5 font-semibold text-on-action transition hover:brightness-110 disabled:opacity-60"
          >
            {loading ? t("login.submitting") : t("login.submit")}
          </button>

          <Link
            to="/"
            className="block text-center text-sm text-muted hover:text-ink"
          >
            ← {t("login.back")}
          </Link>
        </form>
      </div>
    </div>
  );
}
