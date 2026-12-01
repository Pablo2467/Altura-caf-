import { NavLink, Outlet } from "react-router-dom";

import { useTranslation } from "react-i18next";

import Icon from "../../components/Icon";

const TABS = [
  {
    to: "/admin",
    key: "dashboard",
    end: true,
  },
  {
    to: "/admin/products",
    key: "products",
    end: false,
  },
  {
    to: "/admin/staff",
    key: "staff",
    end: false,
  },
  {
    to: "/admin/database",
    key: "database",
    end: false,
  },
] as const;

export default function AdminLayout() {
  const { t } = useTranslation();

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-7">
      {/* Sidebar */}

      <aside className="min-w-0 lg:sticky lg:top-5 lg:self-start">
        <div className="kg-surface rounded-2xl p-2 lg:p-3">
          <p className="hidden px-3 pb-3 pt-2 text-xs font-semibold uppercase tracking-widest text-muted lg:block">
            {t("ui.workspace")}
          </p>

          <nav
            aria-label={t("admin.title")}
            className="no-scrollbar flex gap-1 overflow-x-auto lg:flex-col"
          >
            {TABS.map((tab) => (
              <NavLink
                key={tab.to}
                to={tab.to}
                end={tab.end}
                className={({ isActive }) =>
                  `flex min-h-11 shrink-0 items-center gap-3 whitespace-nowrap rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? "kg-gold kg-state-chip kg-state-active font-semibold"
                      : "text-muted hover:bg-raised hover:text-ink"
                  }`
                }
              >
                <Icon name={tab.key} className="size-5 shrink-0" />

                {t(`admin.nav.${tab.key}`)}
              </NavLink>
            ))}
          </nav>
        </div>

        <p className="hidden px-3 py-4 text-xs text-muted lg:block">
          Kodelia Gastro · {t("roles.ADMIN")}
        </p>
      </aside>

      {/* Contenido de la ruta activa */}

      <div className="min-w-0">
        <Outlet />
      </div>
    </div>
  );
}
