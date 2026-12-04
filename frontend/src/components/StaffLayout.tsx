import { Outlet, useNavigate } from "react-router-dom";

import { useTranslation } from "react-i18next";

import { useAuthStore } from "../stores/authStore";

import LanguageSwitcher from "./LanguageSwitcher";
import ThemeSwitcher from "./ThemeSwitcher";
import Brand from "./Brand";
import Icon from "./Icon";
import { useStaffBranding } from "../hooks/useStaffBranding";
import { brandingStyle } from "../utils/branding";
import { useBrandDocument } from '../hooks/useBrandDocument';

export default function StaffLayout() {
  const { t } = useTranslation();

  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const isGlobal = user?.role === "ADMIN" && user.canManageAllBranches === true;

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  const brandQuery = useStaffBranding();

  const branding = brandQuery.isSuccess ? brandQuery.data : null;
  useBrandDocument(branding);

  return (
    <div
      className={`min-h-screen bg-canvas text-ink ${
        branding ? "kg-brand-scope" : ""
      }`}
      style={branding ? brandingStyle(branding.primaryColor) : undefined}
    >
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-3 py-3 sm:px-6">
          {/* MARCA Y ROL */}

          <div className="flex min-w-0 flex-wrap items-center gap-3">
            <Brand branding={branding} />

            {user && (
              <span className="rounded-lg border border-line px-2 py-1 text-xs font-medium text-muted">
                {isGlobal
                  ? t("admin.staff.globalAdmin")
                  : t(`roles.${user.role}`)}
              </span>
            )}
          </div>

          {/* USUARIO Y PREFERENCIAS */}

          <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
            <span className="mr-auto max-w-40 truncate text-xs font-medium text-muted sm:mr-0">
              {user?.name}
            </span>

            <ThemeSwitcher />

            <LanguageSwitcher />

            <button
              onClick={handleLogout}
              aria-label={t("logout")}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-line px-3 text-sm font-medium text-muted hover:bg-raised"
            >
              <Icon name="logout" className="size-4" />

              <span className="hidden lg:inline">{t("logout")}</span>
            </button>
          </div>
        </div>

        {/* IDENTIFICACION DE SEDE */}

        {user && (
          <div className="border-t border-line bg-canvas">
            <div className="mx-auto flex max-w-[1600px] flex-wrap items-center gap-2 px-3 py-2.5 sm:px-6">
              <Icon name="pin" className="size-4 text-accent" />

              <span className="text-xs font-semibold text-muted">
                {t("admin.staff.currentBranch")}:
              </span>

              <span className="text-sm font-semibold text-ink">
                {user.branchName ?? t("admin.staff.unassigned")}
              </span>

              {isGlobal && (
                <span className="rounded-md bg-violet-700 px-2 py-1 text-xs font-semibold text-white">
                  {t("admin.staff.globalStaffScope")}
                </span>
              )}
            </div>
          </div>
        )}
      </header>

      <main
        className={`mx-auto min-w-0 px-3 py-5 sm:px-6 sm:py-7 ${
          user?.role === "WAITER" ? "max-w-6xl" : "max-w-[1600px]"
        }`}
      >
        <Outlet />
      </main>
    </div>
  );
}
