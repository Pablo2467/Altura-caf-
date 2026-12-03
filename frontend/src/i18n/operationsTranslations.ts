import { useTranslation } from "react-i18next";

const es = {
  pulse: "Kodelia Pulse",
  flow: "Kodelia Flow",

  pulseTitle: "Inteligencia operativa",
  flowTitle: "Centro de control",

  pulseDescription: "Comprende el rendimiento de tu establecimiento.",

  flowDescription: "Supervisa mesas, pedidos y estaciones de trabajo.",

  branch: "Sede",
  period: "Periodo",
  today: "Hoy",
  days7: "Últimos 7 días",
  days30: "Últimos 30 días",

  loading: "Cargando información...",
  error: "No fue posible consultar la información.",
  retry: "Reintentar",
  refresh: "Actualizar",
  updating: "Actualizando...",
  updated: "Última actualización",

  autoRefresh: "Actualización automática cada 5 segundos",

  noData: "Sin datos",

  revenue: "Ventas registradas",
  paidOrders: "Pedidos pagados",
  createdOrders: "Pedidos registrados",
  averageTicket: "Ticket promedio",

  hourly: "Demanda por hora",
  hourlyHint:
    "Pedidos registrados por hora colombiana durante el periodo seleccionado.",

  orders: "Pedidos",
  peakHour: "Hora de mayor demanda",

  production: "Rendimiento de producción",

  productionHint:
    "Indicadores basados en líneas de producción completadas durante el periodo.",

  completedLines: "Líneas completadas",
  completedUnits: "Unidades preparadas",

  waiting: "Espera",
  preparingTime: "Preparación",
  totalTime: "Tiempo total",

  onTime: "Dentro del objetivo",
  station: "Estación",

  noProduction: "Todavía no hay datos de producción completada.",

  service: "Rendimiento del servicio",

  serviceHint:
    "Solo se incluyen tareas finalizadas correctamente durante el periodo.",

  completedTasks: "Tareas completadas",
  assignedSamples: "Tareas con asignación",

  assignment: "Tiempo hasta asignación",
  resolution: "Tiempo hasta resolución",

  topProducts: "Productos más vendidos",

  productsHint: "Productos de pedidos pagados durante el periodo.",

  product: "Producto",
  units: "Unidades",
  amount: "Importe",

  occupancy: "Ocupación actual",
  tables: "Mesas",

  available: "Disponibles",
  occupied: "Ocupadas",
  cleaning: "En limpieza",

  activeOrders: "Pedidos activos",
  readyOrders: "Pedidos listos",
  activeTasks: "Solicitudes activas",

  lateTasks: "Solicitudes demoradas",
  lateProduction: "Preparaciones demoradas",

  table: "Mesa",
  tableMap: "Estado de las mesas",
  waiter: "Mesero",

  consumption: "Consumo registrado",
  openTime: "Tiempo de apertura",

  progress: "Progreso de producción",
  alerts: "Alertas operativas",

  noAlerts: "No se detectaron retrasos ni inconsistencias en este momento.",

  stationLoad: "Carga de las estaciones",
  oldest: "Mayor espera acumulada",

  pending: "Pendientes",
  preparing: "Preparando",
  ready: "Listos",
  late: "Retrasados",
  target: "Objetivo",
  elapsed: "Tiempo transcurrido",

  activeService: "Cola de servicio",
  unassigned: "Sin asignar",
  assigned: "Asignado a",

  noTasks: "No hay solicitudes activas.",
  noTables: "No hay mesas registradas.",
  noProducts: "No hay productos vendidos en este periodo.",

  inconsistent: "Estado de mesa inconsistente",

  inconsistentHint: "Revisa el estado de la mesa y sus pedidos abiertos.",

  attentionHint: "La alerta de servicio se activa al alcanzar 5 minutos.",

  productionDisabled:
    "La sede todavía utiliza el sistema de producción tradicional.",

  status: {
    AVAILABLE: "Disponible",
    OCCUPIED: "Ocupada",
    CLEANING: "En limpieza",

    PENDING: "Pedido pendiente",
    PREPARING: "En preparación",
    READY: "Listo para entregar",
    DELIVERED: "Entregado",

    OPEN: "Pendiente",
    CLAIMED: "Asignada",
  },

  task: {
    ATTENTION: "Atención al cliente",
    DELIVER_ORDER: "Entregar pedido",
    REQUEST_BILL: "Solicitar cuenta",
    CLEAN_TABLE: "Limpiar mesa",
  },
};

const en: typeof es = {
  pulse: "Kodelia Pulse",
  flow: "Kodelia Flow",

  pulseTitle: "Operational intelligence",
  flowTitle: "Control center",

  pulseDescription: "Understand your location performance.",

  flowDescription: "Monitor tables, orders and workstations.",

  branch: "Location",
  period: "Period",
  today: "Today",
  days7: "Last 7 days",
  days30: "Last 30 days",

  loading: "Loading information...",
  error: "Information could not be loaded.",
  retry: "Try again",
  refresh: "Refresh",
  updating: "Updating...",
  updated: "Last update",

  autoRefresh: "Automatic updates every 5 seconds",

  noData: "No data",

  revenue: "Recorded sales",
  paidOrders: "Paid orders",
  createdOrders: "Recorded orders",
  averageTicket: "Average ticket",

  hourly: "Hourly demand",
  hourlyHint:
    "Orders recorded by Colombian local hour during the selected period.",

  orders: "Orders",
  peakHour: "Peak demand hour",

  production: "Production performance",

  productionHint:
    "Metrics based on production lines completed during the period.",

  completedLines: "Completed lines",
  completedUnits: "Prepared units",

  waiting: "Waiting",
  preparingTime: "Preparation",
  totalTime: "Total time",

  onTime: "Within target",
  station: "Station",

  noProduction: "No completed production data yet.",

  service: "Service performance",

  serviceHint:
    "Only successfully completed tasks during the period are included.",

  completedTasks: "Completed tasks",
  assignedSamples: "Assigned task samples",

  assignment: "Time to assignment",
  resolution: "Time to resolution",

  topProducts: "Best-selling products",

  productsHint: "Products from orders paid during the period.",

  product: "Product",
  units: "Units",
  amount: "Amount",

  occupancy: "Current occupancy",
  tables: "Tables",

  available: "Available",
  occupied: "Occupied",
  cleaning: "Cleaning",

  activeOrders: "Active orders",
  readyOrders: "Ready orders",
  activeTasks: "Active requests",

  lateTasks: "Delayed requests",
  lateProduction: "Delayed preparations",

  table: "Table",
  tableMap: "Table status",
  waiter: "Waiter",

  consumption: "Recorded consumption",
  openTime: "Time since opening",

  progress: "Production progress",
  alerts: "Operational alerts",

  noAlerts: "No delays or inconsistencies detected at this time.",

  stationLoad: "Station workload",
  oldest: "Longest elapsed time",

  pending: "Pending",
  preparing: "Preparing",
  ready: "Ready",
  late: "Delayed",
  target: "Target",
  elapsed: "Elapsed time",

  activeService: "Service queue",
  unassigned: "Unassigned",
  assigned: "Assigned to",

  noTasks: "There are no active requests.",
  noTables: "No tables registered.",
  noProducts: "No products sold during this period.",

  inconsistent: "Inconsistent table status",

  inconsistentHint: "Review the table status and its open orders.",

  attentionHint: "Service alerts start at 5 minutes.",

  productionDisabled: "This location still uses traditional production.",

  status: {
    AVAILABLE: "Available",
    OCCUPIED: "Occupied",
    CLEANING: "Cleaning",

    PENDING: "Order pending",
    PREPARING: "Preparing",
    READY: "Ready for delivery",
    DELIVERED: "Delivered",

    OPEN: "Pending",
    CLAIMED: "Assigned",
  },

  task: {
    ATTENTION: "Customer assistance",
    DELIVER_ORDER: "Deliver order",
    REQUEST_BILL: "Request bill",
    CLEAN_TABLE: "Clean table",
  },
};

export function useOperationsText() {
  const { i18n } = useTranslation();

  const english = (i18n.resolvedLanguage ?? i18n.language ?? "es").startsWith(
    "en",
  );

  const locale = english ? "en-US" : "es-CO";

  return {
    s: english ? en : es,
    english,
    locale,
  };
}
