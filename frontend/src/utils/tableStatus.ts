import type { OrderStatus, TableSummary } from "../types";

export type TableVisual =
  | "free"
  | "pending"
  | "preparing"
  | "ready"
  | "served"
  | "cleaning";

export const VISUAL_ORDER: TableVisual[] = [
  "free",
  "pending",
  "preparing",
  "ready",
  "served",
  "cleaning",
];

interface VisualStyle {
  icon: string;
  tone: string;
  card: string;
  badge: string;
  number: string;
  bar: string;
  chipOn: string;
  chipOff: string;
  glow: string;
  filledCard: string;
  filledBadge: string;
  filledIcon: string;
  filledAction: string;
  filledChip: string;
}

type LegacyStyle = Pick<
  VisualStyle,
  "card" | "badge" | "number" | "bar" | "chipOff"
>;

function createVisual(
  state: TableVisual,
  icon: string,
  legacy: LegacyStyle,
): VisualStyle {
  const tone = state === "cleaning" ? "kg-gold" : `kg-${state}`;

  return {
    icon,
    tone,
    ...legacy,

    chipOn: "bg-inverse text-on-inverse",

    glow: "",

    filledCard: `${tone} kg-play-card`,
    filledBadge: `${tone} kg-play-badge`,
    filledIcon: `${tone} kg-play-icon`,
    filledAction: `${tone} kg-play-action`,
    filledChip: `${tone} kg-play-chip`,
  };
}

export const TABLE_VISUALS: Record<TableVisual, VisualStyle> = {
  free: createVisual("free", "🪑", {
    card: "bg-surface border-emerald-500/30 hover:bg-raised",
    badge: "bg-emerald-500/10 text-tone-green",
    number: "text-tone-green",
    bar: "bg-emerald-500",
    chipOff: "bg-emerald-500/10 text-tone-green",
  }),

  pending: createVisual("pending", "🕒", {
    card: "bg-surface border-amber-500/30 hover:bg-raised",
    badge: "bg-amber-500/10 text-tone-amber",
    number: "text-tone-amber",
    bar: "bg-amber-500",
    chipOff: "bg-amber-500/10 text-tone-amber",
  }),

  preparing: createVisual("preparing", "☕", {
    card: "bg-surface border-blue-500/30 hover:bg-raised",
    badge: "bg-blue-500/10 text-tone-blue",
    number: "text-tone-blue",
    bar: "bg-blue-500",
    chipOff: "bg-blue-500/10 text-tone-blue",
  }),

  ready: createVisual("ready", "🛎️", {
    card: "bg-surface border-violet-500/30 hover:bg-raised",
    badge: "bg-violet-500/10 text-tone-purple",
    number: "text-tone-purple",
    bar: "bg-violet-500",
    chipOff: "bg-violet-500/10 text-tone-purple",
  }),

  served: createVisual("served", "🍽️", {
    card: "bg-surface border-line hover:bg-raised",
    badge: "bg-overlay/10 text-muted",
    number: "text-muted",
    bar: "bg-zinc-500",
    chipOff: "bg-overlay/10 text-muted",
  }),

  cleaning: createVisual("cleaning", "🧹", {
    card: "bg-surface border-caramelo/40 hover:bg-raised",
    badge: "bg-caramelo/15 text-accent",
    number: "text-accent",
    bar: "bg-caramelo",
    chipOff: "bg-caramelo/15 text-accent",
  }),
};

export function visualOfOrder(status: OrderStatus | null): TableVisual {
  switch (status) {
    case "PENDING":
      return "pending";

    case "PREPARING":
      return "preparing";

    case "READY":
      return "ready";

    case "DELIVERED":
      return "served";

    default:
      return "free";
  }
}

export function visualOf(table: TableSummary): TableVisual {
  if (table.status === "CLEANING") {
    return "cleaning";
  }

  if (table.status === "AVAILABLE") {
    return "free";
  }

  return table.orderStatus ? visualOfOrder(table.orderStatus) : "pending";
}
