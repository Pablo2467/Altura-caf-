import { useTranslation } from 'react-i18next';

interface Props {
  loading?: boolean;
  error?: boolean;
  onRetry?: () => void;
}

export default function StateBlock({
  loading,
  error,
  onRetry,
}: Props) {
  const { t } = useTranslation();

  if (error) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-tone-red"
      >
        <span>{t('error')}</span>

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="min-h-11 rounded-lg border border-red-500/40 px-3 font-semibold hover:bg-red-500/10"
          >
            {t('retry')}
          </button>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="space-y-3"
      >
        <span className="sr-only">
          {t('loading')}
        </span>

        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-20 animate-pulse rounded-xl bg-overlay/10"
          />
        ))}
      </div>
    );
  }

  return null;
}