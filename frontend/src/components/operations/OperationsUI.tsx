import type { ReactNode } from "react";

export type MetricColor =
  | "green"
  | "blue"
  | "purple"
  | "amber"
  | "red"
  | "cyan";

const COLORS: Record<MetricColor, string> = {
  green: "bg-emerald-700 text-white",
  blue: "bg-blue-600 text-white",
  purple: "bg-violet-700 text-white",
  amber: "bg-amber-400 text-amber-950",
  red: "bg-red-700 text-white",
  cyan: "bg-cyan-800 text-white",
};

// ==========================================
// TARJETAS DE INDICADORES
// ==========================================

export function MetricCard({
  label,
  value,
  color,
  detail,
}: {
  label: string;
  value: ReactNode;
  color: MetricColor;
  detail?: ReactNode;
}) {
  return (
    <article
      className={`min-w-0 space-y-3 rounded-2xl p-5 shadow-sm ${COLORS[color]}`}
    >
      <p className="text-xs font-bold uppercase tracking-wide opacity-90">
        {label}
      </p>

      <p className="break-words text-2xl font-black tracking-tight tabular-nums sm:text-3xl">
        {value}
      </p>

      {detail !== undefined && (
        <p className="rounded-lg bg-black/10 px-3 py-2 text-xs font-medium">
          {detail}
        </p>
      )}
    </article>
  );
}

// ==========================================
// PANELES OPERATIVOS
// ==========================================

export function OperationsPanel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="min-w-0 space-y-4 rounded-2xl border border-line bg-surface p-4 sm:p-5">
      <header>
        <h2 className="text-xl font-black tracking-tight">{title}</h2>

        {description && (
          <p className="mt-1 text-sm text-muted">{description}</p>
        )}
      </header>

      {children}
    </section>
  );
}

// ==========================================
// ESTADOS SIN INFORMACION
// ==========================================

export function EmptyOperations({ text }: { text: string }) {
  return (
    <p className="rounded-xl border border-dashed border-line p-5 text-center text-sm text-muted">
      {text}
    </p>
  );
}

// ==========================================
// BARRA DE PROGRESO
// ==========================================

export function ProgressBar({ value }: { value: number }) {
  const percent = Math.max(0, Math.min(100, value));

  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(percent)}
      aria-label="Progress"
      className="h-2.5 overflow-hidden rounded-full bg-current/15"
    >
      <div
        className="h-full rounded-full bg-current transition-all"
        style={{
          width: `${percent}%`,
        }}
      />
    </div>
  );
}
