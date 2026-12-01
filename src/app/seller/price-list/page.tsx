import type { Metadata } from "next";

import { AdminProductPriceList } from "@/features/products/components/AdminProductPriceList";
import { dashboardProductListParamsSchema } from "@/features/products/schemas/product.schema";
import { getOwnShopId, requireSessionUser } from "@/lib/supabase/queries";

export const metadata: Metadata = { title: "Price List — Seller Portal" };

export default async function SellerPriceListPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [rawParams, user] = await Promise.all([searchParams, requireSessionUser()]);
  const parsed = dashboardProductListParamsSchema.safeParse(rawParams);
  if (!parsed.success) {
    return <div className="p-6 text-sm text-destructive">Those price list filters are invalid.</div>;
  }

  const shopId = await getOwnShopId(user.id);
  const owner = { sellerId: user.id, shopId };
  // Sellers never select a shop scope from URL input. The owner filter and RLS
  // both constrain products, while variants are read under the caller's RLS.
  const sellerParams = { ...parsed.data, shopId: undefined };

  return (
    <div className="flex flex-col gap-6 p-5 lg:p-7">
      <header>
        <h1 className="text-2xl font-semibold text-foreground">Price List</h1>
        <p className="text-sm text-muted-foreground">
          Product and variant prices for your shop.
        </p>
      </header>
      <AdminProductPriceList
        shops={[]}
        params={sellerParams}
        owner={owner}
        isAdmin={false}
      />
    </div>
  );
}
