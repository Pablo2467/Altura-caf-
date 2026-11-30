import { useTranslation } from 'react-i18next';
import Icon from './Icon';

export default function Brand() {
  const { t } = useTranslation();

  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-action text-on-action">
        <Icon name="coffee" className="size-5" />
      </span>

      <div className="min-w-0">
        <span className="block truncate text-sm font-semibold leading-tight text-ink sm:text-base">
          {t('brand')}
        </span>

        <span className="block text-[10px] font-medium tracking-wide text-muted">
          Kodelia Gastro
        </span>
      </div>
    </div>
  );
}