export type ReportDays = 1 | 7 | 30;

export type TaskType =
  | "ATTENTION"
  | "DELIVER_ORDER"
  | "REQUEST_BILL"
  | "CLEAN_TABLE";

export type TaskStatus = "OPEN" | "CLAIMED";

export type FlowTableStatus = "AVAILABLE" | "OCCUPIED" | "CLEANING";

export type FlowOrderStatus = "PENDING" | "PREPARING" | "READY" | "DELIVERED";

export interface OperationsBranch {
  id: number;
  name: string;
  productionEnabled: boolean;
}

export interface OperationsAccess {
  branches: OperationsBranch[];
  global: boolean;
  defaultBranchId: number;
}

export interface StationMetric {
  stationId: number;
  nameEs: string;
  nameEn: string;
  completedLines: number;
  completedUnits: number;
  averageWaiting: number | null;
  averagePreparation: number | null;
  averageTotal: number | null;
  onTimePercentage: number | null;
}

export interface ServiceMetric {
  type: TaskType;
  completed: number;
  assignedSamples: number;
  averageAssignment: number | null;
  averageResolution: number | null;
}

export interface ProductMetric {
  productId: number;
  nameEs: string;
  nameEn: string;
  units: number;
  revenue: number;
}

export interface PulseResponse {
  branch: OperationsBranch;

  range: {
    days: ReportDays;
    start: string;
    end: string;
    startDate: string;
    endDate: string;
    timeZone: string;
  };

  generatedAt: string;

  summary: {
    revenue: number;
    paidOrders: number;
    createdOrders: number;
    averageTicket: number | null;
    completedLines: number;
    completedUnits: number;
    averageWaiting: number | null;
    averagePreparation: number | null;
    averageTotal: number | null;
    onTimePercentage: number | null;
  };

  hourly: {
    hour: number;
    orders: number;
  }[];

  stations: StationMetric[];
  service: ServiceMetric[];
  topProducts: ProductMetric[];
}

export interface FlowTable {
  id: number;
  number: number;
  status: FlowTableStatus;
  orderId: number | null;
  orderStatus: FlowOrderStatus | null;
  waiter: string | null;
  total: number;
  openSeconds: number | null;
  productionManaged: boolean;
  totalLines: number;
  readyLines: number;
  activeTasks: number;
  lateTasks: number;
  lateProduction: number;
  inconsistent: boolean;
}

export interface FlowStation {
  id: number;
  nameEs: string;
  nameEn: string;
  pending: number;
  preparing: number;
  ready: number;
  late: number;
  oldestSeconds: number;
}

export interface FlowTask {
  id: number;
  type: TaskType;
  status: TaskStatus;
  orderId: number;
  tableId: number;
  tableNumber: number;
  assignedTo: string | null;
  ageSeconds: number;
  late: boolean;
}

export interface LateProductionItem {
  itemId: number;
  orderId: number;
  tableNumber: number;
  stationId: number;
  nameEs: string;
  nameEn: string;
  quantity: number;
  ageSeconds: number;
  targetMinutes: number;
}

export interface FlowResponse {
  branch: OperationsBranch;
  generatedAt: string;
  taskAlertSeconds: number;

  summary: {
    tables: number;
    occupied: number;
    available: number;
    cleaning: number;
    occupancy: number | null;
    activeOrders: number;
    readyOrders: number;
    activeTasks: number;
    lateTasks: number;
    lateProduction: number;
    inconsistentTables: number;
  };

  tables: FlowTable[];
  stations: FlowStation[];
  tasks: FlowTask[];
  lateItems: LateProductionItem[];
}
