import { useTranslation } from 'react-i18next';

const LANGS = ['es', 'en'] as const;

export default function LanguageSwitcher({ dark = false }: { dark?: boolean }) {
  const { i18n, t } = useTranslation();
  const current = (i18n.resolvedLanguage ?? 'es').slice(0, 2);

  return (
    <div
      role="group"
      aria-label={t('language')}
      className={`flex shrink-0 rounded-full p-1 text-sm font-semibold ${
        dark ? 'bg-white/10' : 'bg-cafe/10'
      }`}
    >
      {LANGS.map((lang) => {
        const active = current === lang;
        return (
          <button
            key={lang}
            type="button"
            aria-pressed={active}
            onClick={() => i18n.changeLanguage(lang)}
            className={`rounded-full px-3 py-1 transition ${
              active
                ? dark
                  ? 'bg-caramelo text-zinc-900'
                  : 'bg-cafe text-white'
                : dark
                  ? 'text-zinc-300'
                  : 'text-cafe'
            }`}
          >
            {lang.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}