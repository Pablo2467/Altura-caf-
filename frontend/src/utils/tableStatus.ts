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

function createVisual(state: TableVisual, icon: string): VisualStyle {
  const tone = `kg-${state}`;

  return {
    icon,
    tone,
    card: `${tone} kg-state-card`,
    badge: `${tone} kg-state-badge`,
    number: `${tone} kg-state-text`,
    bar: `${tone} kg-state-bar`,
    chipOn: `${tone} kg-state-chip kg-state-active`,
    chipOff: `${tone} kg-state-chip`,
    glow: "",
    filledCard: `${tone} kg-play-card`,
    filledBadge: `${tone} kg-play-badge`,
    filledIcon: `${tone} kg-play-icon`,
    filledAction: `${tone} kg-play-action`,
    filledChip: `${tone} kg-play-chip`,
  };
}


export const TABLE_VISUALS: Record<TableVisual, VisualStyle> = {
  free: createVisual("free", "🪑"),

  pending: createVisual("pending", "🕒"),

  preparing: createVisual("preparing", "☕"),

  ready: createVisual("ready", "🛎️"),

  served: createVisual("served", "🍽️"),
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
