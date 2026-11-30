import type { InventoryItem, StockStatus } from "@/features/inventory/types/inventory.types";

export interface InventoryReportTotals {
  /** All recorded units, including stock not yet allocated to variants. */
  physicalUnits: number;
  /** Product-level and variant-level inventory rows that are sellable. */
  sellableUnits: number;
  unallocatedUnits: number;
  sellableRows: number;
  byStatus: Record<StockStatus, { rows: number; units: number }>;
}

/** Counts every inventory row exactly once; parent rows for variant products are unallocated stock. */
export function summarizeInventory(items: InventoryItem[]): InventoryReportTotals {
  const byStatus: InventoryReportTotals["byStatus"] = {
    in_stock: { rows: 0, units: 0 },
    low_stock: { rows: 0, units: 0 },
    out_of_stock: { rows: 0, units: 0 },
  };
  let physicalUnits = 0;
  let sellableUnits = 0;
  let unallocatedUnits = 0;
  let sellableRows = 0;

  for (const item of items) {
    physicalUnits += item.quantity;
    if (item.isUnassigned) {
      unallocatedUnits += item.quantity;
      continue;
    }
    sellableUnits += item.quantity;
    sellableRows += 1;
    byStatus[item.stockStatus].rows += 1;
    byStatus[item.stockStatus].units += item.quantity;
  }

  return { physicalUnits, sellableUnits, unallocatedUnits, sellableRows, byStatus };
}

export interface InventoryReportGroup {
  key: string;
  name: string;
  items: InventoryItem[];
}

export function groupInventoryReport(items: InventoryItem[]): InventoryReportGroup[] {
  const groups = new Map<string, InventoryReportGroup>();
  for (const item of items) {
    const key = item.shopId ?? "unassigned-shop";
    const group = groups.get(key);
    if (group) group.items.push(item);
    else groups.set(key, { key, name: item.shopId ? item.shopName ?? "Unknown shop" : "Unassigned Inventory", items: [item] });
  }
  return [...groups.values()].sort((a, b) => {
    if (a.key === "unassigned-shop") return 1;
    if (b.key === "unassigned-shop") return -1;
    return a.name.localeCompare(b.name);
  });
}
