import { useTranslation } from 'react-i18next';

interface Props {
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
  light?: boolean;
}

export default function StateBlock({ loading, error, onRetry, light = false }: Props) {
  const { t } = useTranslation();

  if (error) {
    return (
      <div
        role="alert"
        className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-sm ${
          light
            ? 'border-red-200 bg-red-50 text-red-700'
            : 'border-red-500/30 bg-red-500/10 text-red-300'
        }`}
      >
        <span>{t('error')}</span>
        {onRetry && (
          <button
            onClick={onRetry}
            className={`rounded-full px-4 py-1.5 font-semibold ${
              light ? 'bg-red-600 text-white' : 'bg-red-400 text-zinc-950'
            }`}
          >
            {t('retry')}
          </button>
        )}
      </div>
    );
  }

  if (loading) {
    const bar = light ? 'bg-cafe/10' : 'bg-white/10';
    return (
      <div role="status" aria-live="polite" className="space-y-3">
        <span className="sr-only">{t('loading')}</span>
        {[0, 1, 2].map((i) => (
          <div key={i} className={`h-20 animate-pulse rounded-2xl ${bar}`} />
        ))}
      </div>
    );
  }

  return null;
}