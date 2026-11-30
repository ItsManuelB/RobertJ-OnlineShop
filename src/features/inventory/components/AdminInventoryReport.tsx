import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { AdminInventoryShopFilter } from "@/features/inventory/components/AdminInventoryShopFilter";
import { StockStatusBadge } from "@/features/inventory/components/StockStatusBadge";
import { groupInventoryReport, summarizeInventory } from "@/features/inventory/utils/inventory-report";
import type { InventoryItem, StockStatus } from "@/features/inventory/types/inventory.types";
import type { Shop } from "@/features/shops/types/shop.types";
import { PrintLabelButton } from "@/features/orders/components/PrintLabelButton";
import { listDashboardInventoryPage } from "@/lib/supabase/queries";
import { PAGINATION } from "@/constants/pagination";

const STATUS_LABELS: Record<StockStatus, string> = {
  in_stock: "In Stock",
  low_stock: "Low Stock",
  out_of_stock: "Out of Stock",
};

async function getCompleteInventory(shopId?: string): Promise<InventoryItem[]> {
  const first = await listDashboardInventoryPage({
    page: 1,
    pageSize: PAGINATION.maxPageSize,
    ...(shopId ? { shopId } : {}),
  });
  if (first.totalPages <= 1) return first.items;

  const remaining: InventoryItem[] = [];
  for (let start = 2; start <= first.totalPages; start += 10) {
    const end = Math.min(start + 9, first.totalPages);
    const batch = await Promise.all(
      Array.from({ length: end - start + 1 }, (_, index) =>
        listDashboardInventoryPage({
          page: start + index,
          pageSize: PAGINATION.maxPageSize,
          ...(shopId ? { shopId } : {}),
        }),
      ),
    );
    remaining.push(...batch.flatMap((result) => result.items));
  }
  return [...first.items, ...remaining];
}

export async function AdminInventoryReport({
  shops,
  shopId,
}: {
  shops: Shop[];
  shopId: string | null;
}) {
  let items: InventoryItem[];
  try {
    // The inventory query remains RLS-scoped; shopId only narrows Admin results.
    items = await getCompleteInventory(shopId ?? undefined);
  } catch {
    return <ErrorState message="We couldn't load the inventory report." />;
  }

  const groups = groupInventoryReport(items);
  const totals = summarizeInventory(items);
  const selectedShop = shops.find((shop) => shop.id === shopId);
  const statusTotals = (Object.keys(STATUS_LABELS) as StockStatus[]).map((status) => ({
    status,
    ...totals.byStatus[status],
  }));

  return (
    <div className="flex flex-col gap-5">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <AdminInventoryShopFilter shops={shops.map(({ id, name }) => ({ id, name }))} />
        <PrintLabelButton label="Print inventory report" />
      </div>
      <div data-print-root className="flex flex-col gap-5 bg-background text-foreground print:bg-white print:text-black">
        <header className="border-b border-border pb-4 print:border-black">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground print:text-black">Inventory Report</p>
          <h1 className="mt-1 text-2xl font-semibold">
            {shopId ? selectedShop?.name ?? "Selected Shop" : "All Shops"}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground print:text-black">
            Current stock from inventory records. {items.length} inventory row{items.length === 1 ? "" : "s"} included.
          </p>
        </header>

        <section aria-label="Inventory totals" className="grid grid-cols-2 gap-3 md:grid-cols-4 print:grid-cols-4">
          <TotalCard label="Recorded units" value={totals.physicalUnits} detail="Each inventory row counted once" />
          <TotalCard label="Sellable units" value={totals.sellableUnits} detail="Excludes unallocated parent stock" />
          <TotalCard label="Unallocated units" value={totals.unallocatedUnits} detail="Parent stock awaiting variant allocation" />
          <TotalCard label="Sellable rows" value={totals.sellableRows} detail="Product or variant rows" />
        </section>

        <section className="flex flex-wrap gap-2" aria-label="Stock status totals">
          {statusTotals.map(({ status, rows, units }) => (
            <div key={status} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 print:border-black">
              <StockStatusBadge status={status} />
              <span className="text-xs text-muted-foreground print:text-black">{rows} rows · {units} units</span>
            </div>
          ))}
        </section>

        <p className="text-xs text-muted-foreground print:text-black">
          Recorded units includes all inventory rows, including parent stock that has not been allocated to variants. That parent quantity is counted once as unallocated stock; stock status totals cover sellable product and variant rows only.
        </p>

        {items.length === 0 ? (
          <EmptyState title="No inventory records" description="No inventory rows match this report scope." />
        ) : (
          <div className="flex flex-col gap-5">
            {groups.map((group) => {
              const groupTotals = summarizeInventory(group.items);
              return (
                <section key={group.key} className="overflow-hidden rounded-xl border border-border print:break-inside-avoid print:rounded-none print:border-black">
                  <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border px-4 py-3 print:border-black">
                    <h2 className="text-base font-semibold">{group.name}</h2>
                    <p className="text-xs text-muted-foreground print:text-black">
                      {group.items.length} rows · {groupTotals.physicalUnits} recorded units · {groupTotals.sellableUnits} sellable · {groupTotals.unallocatedUnits} unallocated
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[42rem] text-left text-sm">
                      <thead className="bg-muted/50 text-xs text-muted-foreground print:bg-gray-100 print:text-black">
                        <tr>
                          <th className="px-3 py-2 font-medium">Product</th>
                          <th className="px-3 py-2 font-medium">Inventory type</th>
                          <th className="px-3 py-2 text-right font-medium">Quantity</th>
                          <th className="px-3 py-2 text-right font-medium">Low-stock threshold</th>
                          <th className="px-3 py-2 font-medium">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border print:divide-gray-300">
                        {group.items.map((item) => (
                          <tr key={item.id} className="print:break-inside-avoid">
                            <td className="px-3 py-2.5 font-medium">{item.productTitle}</td>
                            <td className="px-3 py-2.5">
                              {item.variantId ? `Variant · ${item.variantLabel ?? "Option"}` : item.isUnassigned ? "Unallocated parent stock" : "Product"}
                            </td>
                            <td className="px-3 py-2.5 text-right tabular-nums">{item.quantity}</td>
                            <td className="px-3 py-2.5 text-right tabular-nums">{item.lowStockThreshold}</td>
                            <td className="px-3 py-2.5">
                              {item.isUnassigned ? <Badge tone="neutral">Unallocated</Badge> : <StockStatusBadge status={item.stockStatus} />}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function TotalCard({ label, value, detail }: { label: string; value: number; detail: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-3 print:rounded-none print:border-black print:bg-white">
      <p className="text-xs font-medium text-muted-foreground print:text-black">{label}</p>
      <p className="mt-1 text-2xl font-semibold tabular-nums">{value.toLocaleString()}</p>
      <p className="mt-1 text-[11px] text-muted-foreground print:text-black">{detail}</p>
    </div>
  );
}
