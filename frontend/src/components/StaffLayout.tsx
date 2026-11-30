import { Outlet, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '../stores/authStore';
import LanguageSwitcher from './LanguageSwitcher';

export default function StaffLayout() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const logout = useAuthStore((s) => s.logout);

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-zinc-900/90 backdrop-blur">
        {/* min-w-0 + truncate: en 360 px el encabezado ya no desborda */}
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-4">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <span className="truncate text-base font-bold text-caramelo sm:text-lg">
              ☕ {t('brand')}
            </span>
            {user && (
              <span className="hidden shrink-0 rounded-full bg-white/10 px-3 py-0.5 text-xs font-semibold text-zinc-200 sm:inline">
                {t(`roles.${user.role}`)}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden text-sm text-zinc-400 md:inline">{user?.name}</span>
            <LanguageSwitcher dark />
            <button
              onClick={handleLogout}
              aria-label={t('logout')}
              className="rounded-full border border-white/20 px-3 py-1.5 text-sm font-semibold text-zinc-200 hover:bg-white/10 sm:px-4"
            >
              <span aria-hidden className="sm:hidden">⎋</span>
              <span className="hidden sm:inline">{t('logout')}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto min-w-0 max-w-6xl px-3 py-6 sm:px-4 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}