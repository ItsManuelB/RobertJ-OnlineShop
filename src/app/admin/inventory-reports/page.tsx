import type { Metadata } from "next";

import { AdminInventoryReport } from "@/features/inventory/components/AdminInventoryReport";
import { dashboardInventoryListParamsSchema } from "@/features/inventory/schemas/inventory.schema";
import { listShops } from "@/lib/supabase/queries";

export const metadata: Metadata = { title: "Inventory Reports — Admin Portal" };

export default async function AdminInventoryReportsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const rawParams = await searchParams;
  const parsed = dashboardInventoryListParamsSchema.safeParse(rawParams);
  const shopId = parsed.success ? parsed.data.shopId ?? null : null;
  const shops = await listShops();

  return (
    <div className="flex flex-col gap-6 p-5 lg:p-7">
      <div className="no-print">
        <h1 className="text-2xl font-semibold text-foreground">Inventory Reports</h1>
        <p className="text-sm text-muted-foreground">
          Review complete stock totals across all shops or for one selected shop.
        </p>
      </div>
      <AdminInventoryReport shops={shops} shopId={shopId} />
    </div>
  );
}
