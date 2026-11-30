import { useTranslation } from 'react-i18next';
import { useThemeStore } from '../stores/themeStore';
import Icon from './Icon';

export default function ThemeSwitcher() {
  const { t } = useTranslation();

  const theme = useThemeStore((s) => s.theme);

  const setTheme = useThemeStore(
    (s) => s.setTheme
  );

  return (
    <div className="flex shrink-0 items-center gap-1 rounded-xl border border-line bg-surface px-2 text-muted">

      <Icon
        name="theme"
        className="size-4 shrink-0"
      />

      <select
        aria-label={t('ui.theme')}
        value={theme}
        onChange={(e) =>
          setTheme(e.target.value as typeof theme)
        }
        className="min-h-10 max-w-24 bg-transparent text-xs font-medium text-ink"
      >
        <option value="system">
          {t('ui.system')}
        </option>

        <option value="light">
          {t('ui.light')}
        </option>

        <option value="dark">
          {t('ui.dark')}
        </option>
      </select>
    </div>
  );
}