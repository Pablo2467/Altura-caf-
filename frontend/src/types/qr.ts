import type { OrderStatus, TableStatus } from "./index";

export type CustomerRequestType = "ATTENTION" | "REQUEST_BILL";

export interface QrTable {
  id: number;
  number: number;
  status: TableStatus;
  branchId: number;
  branchName: string;
  qrToken: string | null;
  orderId: number | null;
  orderStatus: OrderStatus | null;
  sessionActive: boolean;
  expiresAt: string | null;
  orderConflict: boolean;
}

export interface PermanentQrResponse {
  tableId: number;
  qrToken: string;
}

export interface TableSessionResponse {
  tableId: number;
  tableNumber: number;
  orderId: number;
  qrToken: string;
  sessionToken: string;
  expiresAt: string;
}

export interface PublicTable {
  tableNumber: number;
  branchName: string;
}

export interface CustomerOrderItem {
  id: number;
  nameEs: string;
  nameEn: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export interface CustomerPendingRequest {
  type: CustomerRequestType;
  status: "OPEN" | "CLAIMED";
}

export interface CustomerOrder {
  tableNumber: number;
  branchName: string;
  status: OrderStatus;
  expiresAt: string;
  items: CustomerOrderItem[];
  total: number;
  pendingRequests: CustomerPendingRequest[];
}

export interface CustomerRequestResponse {
  accepted: boolean;
  alreadyPending: boolean;
  type: CustomerRequestType;
}
