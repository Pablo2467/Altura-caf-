import { useTranslation } from 'react-i18next';

const LANGS = ['es', 'en'] as const;

export default function LanguageSwitcher() {
  const { i18n, t } = useTranslation();

  const current = (
    i18n.resolvedLanguage ?? 'es'
  ).slice(0, 2);

  return (
    <div
      role="group"
      aria-label={t('language')}
      className="flex shrink-0 rounded-xl border border-line bg-surface p-0.5 text-xs font-semibold"
    >
      {LANGS.map((lang) => (
        <button
          key={lang}
          type="button"
          aria-pressed={current === lang}
          onClick={() => i18n.changeLanguage(lang)}
          className={`min-h-10 rounded-lg px-2.5 transition ${
            current === lang
              ? 'bg-action text-on-action'
              : 'text-muted hover:bg-raised'
          }`}
        >
          {lang.toUpperCase()}
        </button>
      ))}
    </div>
  );
}