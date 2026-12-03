import { useOperationsText } from "../../i18n/operationsTranslations";

export function useOperationFormat() {
  const { s, locale } = useOperationsText();

  const money = (value: number | null) => {
    if (value === null) {
      return s.noData;
    }

    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency: "COP",
      currencyDisplay: "narrowSymbol",
      maximumFractionDigits: 0,
    }).format(value);
  };

  const number = (value: number) => new Intl.NumberFormat(locale).format(value);

  const percent = (value: number | null) =>
    value === null
      ? s.noData
      : `${new Intl.NumberFormat(locale, {
          maximumFractionDigits: 1,
        }).format(value)}%`;

  const duration = (value: number | null) => {
    if (value === null) {
      return s.noData;
    }

    const total = Math.max(0, Math.round(value));

    const hours = Math.floor(total / 3600);

    const minutes = Math.floor((total % 3600) / 60);

    const seconds = total % 60;

    return [
      ...(hours > 0 ? [`${hours} h`] : []),
      `${minutes} min`,
      `${seconds} s`,
    ].join(" ");
  };

  const dateTime = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      dateStyle: "short",
      timeStyle: "medium",
      timeZone: "America/Bogota",
    }).format(new Date(value));

  return {
    money,
    number,
    percent,
    duration,
    dateTime,
  };
}
