export interface Bar {
  key: string;
  label: string;
  value: number;
  tooltip: string;
}

interface Props {
  bars: Bar[];
  emptyText: string;
}

export default function BarChart({ bars, emptyText }: Props) {
  const max = Math.max(0, ...bars.map((b) => b.value));

  if (max === 0) {
    return (
      <div className="flex min-h-40 items-center justify-center rounded-xl border border-dashed border-line">
        <p className="text-center text-sm text-muted">{emptyText}</p>
      </div>
    );
  }

  const step = Math.ceil(bars.length / 16);

  return (
    <div className="min-w-0">
      <div className="relative">
        {/* Líneas de referencia */}

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 flex flex-col justify-between"
        >
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="border-t border-dashed border-line/70" />
          ))}
        </div>

        {/* Barras */}

        <div className="relative flex h-44 items-end gap-1 sm:h-56 sm:gap-2">
          {bars.map((b) => (
            <div
              key={b.key}
              title={b.tooltip}
              role="img"
              aria-label={b.tooltip}
              className="flex h-full min-w-0 flex-1 items-end"
            >
              <div
                className={`w-full rounded-t-lg ${
                  b.value > 0 ? "kg-chart-bar" : "bg-overlay/5"
                }`}
                style={{
                  height: `${
                    b.value > 0 ? Math.max((b.value / max) * 100, 3) : 2
                  }%`,
                }}
              />
            </div>
          ))}
        </div>
      </div>

      {/* Etiquetas */}

      <div className="mt-3 flex gap-1 sm:gap-2">
        {bars.map((b, i) => (
          <span
            key={b.key}
            className="flex min-w-0 flex-1 justify-center text-[10px] font-medium text-muted"
          >
            <span className="whitespace-nowrap">
              {i % step === 0 ? b.label : ""}
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}
