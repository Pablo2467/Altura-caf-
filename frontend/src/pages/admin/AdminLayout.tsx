import { Navigate, NavLink, Outlet, useLocation } from "react-router-dom";

import { useTranslation } from "react-i18next";

import { useAuthStore } from "../../stores/authStore";

import { useQrText } from "../../i18n/qrTranslations";

import { useProductionText } from "../../i18n/productionTranslations";

import { useOperationsText } from "../../i18n/operationsTranslations";

import Icon from "../../components/Icon";

import type { IconName } from "../../components/Icon";
import { useBrandingText } from "../../i18n/brandingTranslations";

interface AdminTab {
  to: string;
  label: string;
  icon: IconName;
  end: boolean;
  globalOnly?: boolean;
}

export default function AdminLayout() {
  const { t } = useTranslation();

  const { s: branding } = useBrandingText();

  const { s: qr } = useQrText();

  const { s: production } = useProductionText();

  const { s: operations } = useOperationsText();

  const location = useLocation();

  const user = useAuthStore((state) => state.user);

  const global = user?.role === "ADMIN" && user.canManageAllBranches === true;

  const tabs: AdminTab[] = [
    {
      to: "/admin",
      label: t("admin.nav.dashboard"),
      icon: "dashboard",
      end: true,
    },

    {
      to: "/admin/pulse",
      label: operations.pulse,
      icon: "clock",
      end: false,
    },

    {
      to: "/admin/flow",
      label: operations.flow,
      icon: "table",
      end: false,
    },

    {
      to: "/admin/production",
      label: production.title,
      icon: "coffee",
      end: false,
    },

    {
      to: "/admin/products",
      label: t("admin.nav.products"),
      icon: "products",
      end: false,
    },

    {
      to: "/admin/staff",
      label: t("admin.nav.staff"),
      icon: "staff",
      end: false,
    },

    {
      to: "/admin/qr",
      label: qr.title,
      icon: "table",
      end: false,
    },

    {
      to: "/admin/database",
      label: t("admin.nav.database"),
      icon: "database",
      end: false,
      globalOnly: true,
    },

    {
      to: "/admin/branding",
      label: branding.nav,
      icon: "palette",
      end: false,
      globalOnly: true,
    },
  ];

  if (!global && location.pathname.startsWith("/admin/database")) {
    return <Navigate to="/admin" replace />;
  }

  const visible = tabs.filter((tab) => !tab.globalOnly || global);

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-7">
      <aside className="min-w-0 lg:sticky lg:top-5 lg:self-start">
        <div className="rounded-2xl border border-line bg-surface p-2 lg:p-3">
          <p className="hidden px-3 pb-3 pt-2 text-xs font-semibold uppercase tracking-widest text-muted lg:block">
            {t("ui.workspace")}
          </p>

          <nav
            aria-label={t("admin.title")}
            className="no-scrollbar flex gap-1 overflow-x-auto lg:flex-col"
          >
            {visible.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `flex min-h-11 shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "bg-action text-on-action"
                      : "text-muted hover:bg-raised hover:text-ink"
                  }`
                }
              >
                <Icon name={tab.icon} className="size-5 shrink-0" />

                {tab.label}
              </NavLink>
            ))}
          </nav>
        </div>

        <p className="hidden px-3 py-4 text-xs text-muted lg:block">
          Kodelia Gastro ·{" "}
          {global ? t("admin.staff.globalAdmin") : t("admin.staff.localAdmin")}
        </p>
      </aside>

      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
