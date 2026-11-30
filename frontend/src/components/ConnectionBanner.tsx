import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useConnectionStore } from '../stores/connectionStore';

export default function ConnectionBanner() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const online = useConnectionStore((s) => s.online);
  const serverDown = useConnectionStore((s) => s.serverDown);
  const setOnline = useConnectionStore((s) => s.setOnline);

  useEffect(() => {
    const on = () => {
      setOnline(true);
      qc.invalidateQueries();
    };
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, [qc, setOnline]);

  if (online && !serverDown) return null;

  return (
    <div
      role="alert"
      className="sticky top-0 z-50 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 bg-amber-300 px-4 py-2 text-center text-sm font-semibold text-zinc-900"
    >
      <span>{online ? t('conn.server') : t('conn.offline')}</span>
      <button
        onClick={() => qc.invalidateQueries()}
        className="rounded-full bg-zinc-900 px-3 py-1 text-xs font-semibold text-white"
      >
        {t('retry')}
      </button>
    </div>
  );
}