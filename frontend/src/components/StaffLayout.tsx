import { Outlet, useNavigate } from "react-router-dom";

import { useTranslation } from "react-i18next";

import { useAuthStore } from "../stores/authStore";

import LanguageSwitcher from "./LanguageSwitcher";
import ThemeSwitcher from "./ThemeSwitcher";
import Brand from "./Brand";
import Icon from "./Icon";

export default function StaffLayout() {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const handleLogout = () => {
    logout();

    navigate("/login", {
      replace: true,
    });
  };

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="border-b border-line bg-surface/95 backdrop-blur-xl lg:sticky lg:top-0 lg:z-40">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Brand />

            {user && (
              <span className="hidden rounded-lg border border-line px-2 py-1 text-xs text-muted sm:inline">
                {t(`roles.${user.role}`)}
              </span>
            )}
          </div>

          <div className="flex w-full flex-wrap items-center justify-end gap-2 sm:w-auto">
            <span className="mr-auto max-w-28 truncate text-xs text-muted sm:mr-0 sm:max-w-48">
              {user?.name}
            </span>

            <ThemeSwitcher />

            <LanguageSwitcher />

            <button
              onClick={handleLogout}
              aria-label={t("logout")}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl border border-line px-2.5 text-sm font-medium text-muted hover:bg-raised"
            >
              <Icon name="logout" className="size-4" />

              <span className="hidden lg:inline">{t("logout")}</span>
            </button>
          </div>
        </div>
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
