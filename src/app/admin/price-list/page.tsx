import type { Metadata } from "next";

import { AdminProductPriceList } from "@/features/products/components/AdminProductPriceList";
import { dashboardProductListParamsSchema } from "@/features/products/schemas/product.schema";
import { listShops } from "@/lib/supabase/queries";

export const metadata: Metadata = { title: "Product Price List — Admin Portal" };

export default async function AdminPriceListPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const rawParams = await searchParams;
  const params = dashboardProductListParamsSchema.safeParse(rawParams);
  if (!params.success) {
    return <div className="p-6 text-sm text-destructive">Those price list filters are invalid.</div>;
  }
  const shops = await listShops();

  return (
    <div className="flex flex-col gap-6 p-5 lg:p-7">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Product Price List</h1>
        <p className="text-sm text-muted-foreground">
          Review product and variant prices across all shops or select one shop.
        </p>
      </header>
      <AdminProductPriceList shops={shops} params={params.data} />
    </div>
  );
}
