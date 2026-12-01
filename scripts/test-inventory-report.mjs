import test from "node:test";
import assert from "node:assert/strict";

import { groupInventoryReport, summarizeInventory } from "../src/features/inventory/utils/inventory-report.ts";

function row({ id, shopId = "shop-a", shopName = "Almera Shop", quantity, status = "in_stock", isUnassigned = false, variantId = null }) {
  return {
    id,
    productId: `product-${id}`,
    productTitle: `Product ${id}`,
    productSlug: `product-${id}`,
    productStatus: "active",
    shopId,
    shopName,
    variantId,
    variantLabel: variantId ? "Blue / Small" : null,
    isUnassigned,
    quantity,
    lowStockThreshold: 5,
    lowStockThresholdOverride: null,
    stockStatus: status,
    createdAt: "2026-11-27T00:00:00.000Z",
    updatedAt: "2026-11-27T00:00:00.000Z",
  };
}

test("summarizes each stock row once and excludes unallocated parent stock from sellable statuses", () => {
  const items = [
    row({ id: "parent", quantity: 3, isUnassigned: true }),
    row({ id: "variant", quantity: 4, variantId: "variant-a", status: "low_stock" }),
    row({ id: "simple", quantity: 0, status: "out_of_stock" }),
  ];

  assert.deepEqual(summarizeInventory(items), {
    physicalUnits: 7,
    sellableUnits: 4,
    unallocatedUnits: 3,
    sellableRows: 2,
    byStatus: {
      in_stock: { rows: 0, units: 0 },
      low_stock: { rows: 1, units: 4 },
      out_of_stock: { rows: 1, units: 0 },
    },
  });
});

test("groups assigned shops separately and keeps null shop rows in Unassigned Inventory", () => {
  const groups = groupInventoryReport([
    row({ id: "unassigned", shopId: null, shopName: null, quantity: 2 }),
    row({ id: "b", shopId: "shop-b", shopName: "Beta", quantity: 1 }),
    row({ id: "a", quantity: 5 }),
  ]);

  assert.deepEqual(groups.map((group) => [group.name, group.items.map((item) => item.id)]), [
    ["Almera Shop", ["a"]],
    ["Beta", ["b"]],
    ["Unassigned Inventory", ["unassigned"]],
  ]);
});
