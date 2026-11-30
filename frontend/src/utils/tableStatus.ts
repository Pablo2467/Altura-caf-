import type { OrderStatus, TableSummary } from "../types";

export type TableVisual = "free" | "pending" | "preparing" | "ready" | "served";

export const VISUAL_ORDER: TableVisual[] = [
  "free",
  "pending",
  "preparing",
  "ready",
  "served",
];

interface VisualStyle {
  icon: string;
  card: string;
  badge: string;
  number: string;
  bar: string;
  chipOn: string;
  chipOff: string;
}

export const TABLE_VISUALS: Record<TableVisual, VisualStyle> = {
  free: {
    icon: "🪑",
    card: "bg-surface border-emerald-500/30 hover:bg-raised",
    badge: "bg-emerald-500/10 text-tone-green",
    number: "text-tone-green",
    bar: "bg-emerald-500",
    chipOn: "bg-inverse text-on-inverse",
    chipOff: "bg-emerald-500/10 text-tone-green hover:bg-raised",
  },

  pending: {
    icon: "🕒",
    card: "bg-surface border-amber-500/30 hover:bg-raised",
    badge: "bg-amber-500/10 text-tone-amber",
    number: "text-tone-amber",
    bar: "bg-amber-500",
    chipOn: "bg-inverse text-on-inverse",
    chipOff: "bg-amber-500/10 text-tone-amber hover:bg-raised",
  },

  preparing: {
    icon: "☕",
    card: "bg-surface border-sky-500/30 hover:bg-raised",
    badge: "bg-sky-500/10 text-tone-blue",
    number: "text-tone-blue",
    bar: "bg-sky-500",
    chipOn: "bg-inverse text-on-inverse",
    chipOff: "bg-sky-500/10 text-tone-blue hover:bg-raised",
  },

  ready: {
    icon: "🛎️",
    card: "bg-surface border-fuchsia-500/30 hover:bg-raised",
    badge: "bg-fuchsia-500/10 text-tone-purple",
    number: "text-tone-purple",
    bar: "bg-fuchsia-500",
    chipOn: "bg-inverse text-on-inverse",
    chipOff: "bg-fuchsia-500/10 text-tone-purple hover:bg-raised",
  },

  served: {
    icon: "🍽️",
    card: "bg-surface border-line hover:bg-raised",
    badge: "bg-overlay/5 text-muted",
    number: "text-muted",
    bar: "bg-zinc-500",
    chipOn: "bg-inverse text-on-inverse",
    chipOff: "bg-overlay/5 text-muted hover:bg-raised",
  },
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
  if (table.status === "AVAILABLE") {
    return "free";
  }

  return table.orderStatus ? visualOfOrder(table.orderStatus) : "pending";
}
