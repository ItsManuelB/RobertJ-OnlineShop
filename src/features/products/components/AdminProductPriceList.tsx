import { EmptyState } from "@/components/feedback/EmptyState";
import { ErrorState } from "@/components/feedback/ErrorState";
import { OrderShopFilter } from "@/features/orders/components/OrderShopFilter";
import { listDashboardProductVariants, listDashboardProductsPage } from "@/lib/supabase/queries";
import { formatCurrency } from "@/lib/utils/currency";
import type { Shop } from "@/features/shops/types/shop.types";
import type { DashboardProductListParams, Product, ProductVariant } from "@/features/products/types/product.types";
import { PaginationControls } from "@/features/products/components/PaginationControls";

export async function AdminProductPriceList({
  shops,
  params,
  owner = null,
  isAdmin = true,
}: {
  shops: Shop[];
  params: DashboardProductListParams;
  /** Null for Admin; seller pages pass their current owner scope. */
  owner?: { sellerId: string; shopId: string | null } | null;
  isAdmin?: boolean;
}) {
  let products: Awaited<ReturnType<typeof listDashboardProductsPage>>;
  let variants: ProductVariant[];
  try {
    [products, variants] = await Promise.all([
      listDashboardProductsPage(owner, params),
      listDashboardProductVariants(),
    ]);
  } catch {
    return <ErrorState message="We couldn't load the product price list." />;
  }

  const shopNameById = new Map(shops.map((shop) => [shop.id, shop.name]));
  const variantsByProduct = new Map<string, ProductVariant[]>();
  const pageProductIds = new Set(products.items.map((product) => product.id));
  for (const variant of variants) {
    if (!pageProductIds.has(variant.productId)) continue;
    const rows = variantsByProduct.get(variant.productId) ?? [];
    rows.push(variant);
    variantsByProduct.set(variant.productId, rows);
  }

  const selectedShop = params.shopId ? shopNameById.get(params.shopId) ?? "Selected shop" : null;
  const assigned = new Map<string, Product[]>();
  const unassigned: Product[] = [];
  for (const product of products.items) {
    if (product.shopId === null) {
      if (!params.shopId) unassigned.push(product);
      continue;
    }
    const rows = assigned.get(product.shopId) ?? [];
    rows.push(product);
    assigned.set(product.shopId, rows);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {isAdmin ? <OrderShopFilter shops={shops.map(({ id, name }) => ({ id, name }))} /> : null}
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {products.total} product{products.total === 1 ? "" : "s"}
        </p>
      </div>
      {products.items.length === 0 ? (
        <EmptyState title="No products found" description="There are no products in this price list." />
      ) : (
        <div className="flex flex-col gap-6">
          {!isAdmin ? (
            <PriceGroup
              title="Your shop"
              products={products.items}
              variantsByProduct={variantsByProduct}
            />
          ) : selectedShop ? (
            <PriceGroup title={selectedShop} products={products.items} variantsByProduct={variantsByProduct} />
          ) : (
            <>
              {[...assigned.entries()]
                .sort(([a], [b]) => (shopNameById.get(a) ?? "").localeCompare(shopNameById.get(b) ?? ""))
                .map(([shopId, rows]) => (
                  <PriceGroup
                    key={shopId}
                    title={shopNameById.get(shopId) ?? "Unknown shop"}
                    products={rows}
                    variantsByProduct={variantsByProduct}
                  />
                ))}
              {unassigned.length > 0 ? (
                <PriceGroup title="Unassigned Products" products={unassigned} variantsByProduct={variantsByProduct} />
              ) : null}
            </>
          )}
        </div>
      )}
      {products.totalPages > 1 ? (
        <PaginationControls page={products.page} totalPages={products.totalPages} themed />
      ) : null}
    </div>
  );
}

function PriceGroup({
  title,
  products,
  variantsByProduct,
}: {
  title: string;
  products: Product[];
  variantsByProduct: Map<string, ProductVariant[]>;
}) {
  if (!products.length) return null;
  return (
    <section className="overflow-hidden rounded-xl border border-border bg-card text-card-foreground">
      <h2 className="border-b border-border px-4 py-3 text-base font-semibold">{title}</h2>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] text-left text-sm">
          <thead className="bg-muted/50 text-xs text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">Product</th>
              <th className="px-4 py-2.5 font-medium">Product price</th>
              <th className="px-4 py-2.5 font-medium">Variant prices</th>
              <th className="px-4 py-2.5 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {products.map((product) => {
              const productVariants = variantsByProduct.get(product.id) ?? [];
              return (
                <tr key={product.id}>
                  <td className="px-4 py-3 font-medium">{product.title}</td>
                  <td className="px-4 py-3">{formatCurrency(product.priceCents, product.currency)}</td>
                  <td className="px-4 py-3">
                    {productVariants.length ? (
                      <ul className="flex flex-col gap-1">
                        {productVariants.map((variant) => (
                          <li key={variant.id}>
                            {[variant.color, variant.size].filter(Boolean).join(" / ") || variant.sku || "Variant"}: {" "}
                            {variant.priceCents === null
                              ? `${formatCurrency(product.priceCents, product.currency)} (inherits product price)`
                              : `${formatCurrency(variant.priceCents, product.currency)} (variant override)`}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <span className="text-muted-foreground">No variants</span>
                    )}
                  </td>
                  <td className="px-4 py-3 capitalize">{product.status.replaceAll("_", " ")}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
