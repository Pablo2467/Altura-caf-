
export type ProductionStatus =
  | 'PENDING'
  | 'PREPARING'
  | 'READY';

export interface ProductionStation {
  id: number;
  branchId: number;
  code: string;
  nameEs: string;
  nameEn: string;
  targetMinutes: number;

  members?: {
    userId: number;
  }[];
}

export interface ProductionConfig {
  branch: {
    id: number;
    name: string;
    productionEnabled: boolean;
  };

  stations: ProductionStation[];

  products: {
    id: number;
    nameEs: string;
    nameEn: string;
    available: boolean;
  }[];

  routes: {
    productId: number;
    stationId: number;
  }[];

  members: {
    id: number;
    name: string;
  }[];
}

export interface ProductionItem {
  id: number;
  quantity: number;
  notes: string | null;
  stationId: number;
  productionStatus: ProductionStatus;
  queuedAt: string;
  startedAt: string | null;
  readyAt: string | null;
  targetMinutes: number;

  product: {
    nameEs: string;
    nameEn: string;
  };
}

export interface ProductionOrder {
  id: number;
  status: ProductionStatus;
  notes: string | null;

  table: {
    number: number;
  };

  totalLines: number;
  readyLines: number;

  items: ProductionItem[];
}

export interface ProductionBoard {
  branch: {
    name: string;
    productionEnabled: boolean;
  };

  stations: ProductionStation[];
  orders: ProductionOrder[];
}
