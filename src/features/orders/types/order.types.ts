import type { UserRole } from "@/constants/roles";
import type { OrderStatus, PaymentStatus } from "@/constants/status";
import type { LifecycleTab } from "@/features/orders/constants/order-lifecycle.constants";

/**
 * Delivery address captured at checkout and snapshotted on the order
 * (`orders.shipping_address` jsonb). Required keys per the schema CHECK:
 * `full_name, line1, city, postal_code, country`; `line2`/`phone` are optional.
 */
export interface ShippingAddress {
  fullName: string;
  line1: string;
  line2: string | null;
  /** Structured fields added in the Phase 2 saved-address work — optional
   * because historical snapshots (and manually-typed addresses that left
   * them blank) never had them. Extra keys on the same jsonb object; no
   * schema/CHECK-constraint change was needed to add them. */
  barangay: string | null;
  city: string;
  province: string | null;
  region: string | null;
  postalCode: string;
  country: string;
  phone: string | null;
}

/**
 * Barangay/city/province/region joined for display on a single line,
 * skipping whichever are blank — shared by `ShippingLabel` and
 * `OrderReceipt` so the two printable documents can never drift on how an
 * address is formatted.
 */
export function formatAddressCityLine(address: ShippingAddress): string {
  return [address.barangay, address.city, address.province, address.region]
    .filter(Boolean)
    .join(", ");
}

/**
 * One immutable line item. `productTitle`, `unitPriceCents`, and `subtotalCents`
 * are snapshots taken at checkout; `productSlug`/`imageUrl` are joined live from
 * the product when RLS still exposes it (a sold/archived product resolves to null
 * — the snapshot fields carry the display).
 */
export interface OrderItem {
  id: string;
  productId: string;
  productTitle: string;
  quantity: number;
  unitPriceCents: number;
  subtotalCents: number;
  productSlug: string | null;
  imageUrl: string | null;
  /** Snapshot reference to the purchased variant, or null for a non-variant line (including every historical order placed before Phase 3c). */
  variantId: string | null;
  /** Snapshot display label (e.g. "Blue / Medium") captured at purchase time — never re-derived from product_variants. */
  variantLabel: string | null;
}

/**
 * One shipment/tracking record per seller order (`order_shipments`). Written
 * by the seller/admin only (buyer read-only). `packedAt` is an advisory audit
 * timestamp set when the seller verifies items and moves To Pack → Ready for
 * Pickup; `courier`/`trackingNumber` are captured atomically at "Mark as
 * shipped". The ship date itself lives on `orders.shipped_at`, never here.
 */
export interface OrderShipment {
  orderId: string;
  courier: string | null;
  trackingNumber: string | null;
  packedAt: string | null;
}

/** Immutable seller/admin delivery proof, separate from buyer receipt confirmation. */
export interface OrderDeliveryProof {
  orderId: string;
  recipientName: string;
  recordedBy: string | null;
  recordedAt: string;
}

/** What the dashboard Shipped tab shows per order: courier, tracking and whole days since it shipped. */
export interface ShippedOrderInfo {
  courier: string | null;
  trackingNumber: string | null;
  daysInTransit: number | null;
}

/** What the dashboard Delivered tab shows per order: days since delivery and how long the buyer can still file a return. */
export interface DeliveredOrderInfo {
  daysSinceDelivery: number | null;
  /** 0 once the return window has closed; null when the delivery date is unknown. */
  returnDaysLeft: number | null;
}

/** Domain model returned by the order service to the rest of the app. */
export interface Order {
  id: string;
  orderNumber: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  /** Durable record of buyer intent at checkout ("cod" | "xendit"), set once at order creation — the source of truth for whether this order can ever reach "To Pay"; see `buyer_order_lifecycle`. */
  paymentMethod: "cod" | "xendit";
  subtotalCents: number;
  shippingFeeCents: number;
  totalCents: number;
  currency: string;
  shippingAddress: ShippingAddress | null;
  notes: string | null;
  buyerId: string;
  /** Buyer display name (full name, falling back to username), or null — shown on the dashboard, not the buyer's own view. */
  buyerName: string | null;
  /** Null when the seller account has since been permanently deleted (see `admin_hard_delete_seller_account`) — the order itself survives. */
  sellerId: string | null;
  /** Seller display name (full name, falling back to username), or "Former Seller" once the account is gone, or null. */
  sellerName: string | null;
  /**
   * The `seller_id` profile's current role — see `Product.sellerRole` for
   * why this matters: `create_order` doesn't require `seller_id` to be a
   * `seller` account, so a "Sold by" label must gate on this before showing
   * `sellerName` (an admin-authored product's order should never expose the
   * admin's personal name).
   */
  sellerRole: UserRole | null;
  /** Null for pre-shop-scoping legacy orders, or an admin-authored listing with no shop. */
  shopId: string | null;
  /** Shop display name, or null when `shopId` is null. Admin-only "shop" column/filter (F-12) — not shown elsewhere. */
  shopName: string | null;
  items: OrderItem[];
  placedAt: string;
  /** Null until the seller/shop-member/admin advances the order to `confirmed` — including for orders placed before this column existed, which can never be backfilled. */
  confirmedAt: string | null;
  /** Null until advanced to `processing` — same backfill caveat as `confirmedAt`. */
  processingAt: string | null;
  paidAt: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  cancelledAt: string | null;
  /** Set once the buyer explicitly confirms receipt of a delivered order (`confirm_order_received`). Null until then — a delivered order is not otherwise considered resolved. */
  buyerConfirmedReceivedAt: string | null;
  /** True while the buyer may still cancel (status in `CANCELLABLE_ORDER_STATUSES`). */
  cancellable: boolean;
  /** Set when this order was placed as part of a multi-seller, one-combined-payment checkout; null for COD and single-seller orders. */
  checkoutGroupId: string | null;
  /** Reason for cancellation — buyer-supplied via `cancelOrderAction`, or seller/admin-supplied via `advanceOrderStatusAction` (required on that path too, COD workflow audit fix). Null only for orders that were never cancelled. */
  cancellationReason: string | null;
  /** Which role actually cancelled the order. Null until `status` first becomes "cancelled". */
  cancelledBy: UserRole | null;
  /**
   * The order's most recent Xendit attempt channel (GCASH/PAYMAYA/CARD), or
   * null for COD / no attempt yet. Populated by `listBuyerOrders` (both the
   * "All"/status-filtered and lifecycle-tab-filtered paths) from
   * `buyer_order_lifecycle`, avoiding an N+1 query per "To Pay" card —
   * `undefined` from every other query path, including `getBuyerOrder`.
   */
  activePaymentChannel?: "GCASH" | "PAYMAYA" | "CARD" | null;
  /**
   * This order's own computed lifecycle bucket (see
   * `buyer_order_lifecycle`'s migration for the precedence rules) — lets the
   * buyer `/orders` list render the right action row per card even in the
   * unfiltered "All" view, not just when a specific tab is selected.
   * Populated by `listBuyerOrders` only; `undefined` elsewhere.
   */
  lifecycleTab?: LifecycleTab;
}

/** Filters accepted by the buyer order listing query. */
export interface OrderListParams {
  page: number;
  pageSize: number;
  /** Order-ID search (ilike `order_number`), per the proposal storyboard. */
  search?: string;
  /** Optional status filter, driven by the chips UI. */
  status?: OrderStatus;
  /** Optional lifecycle-tab filter, driven by `OrderLifecycleTabs` (buyer `/orders` only) — mutually exclusive with `status` in practice, but not enforced here. */
  lifecycleTab?: LifecycleTab;
  /** Buyer `/orders` only: orders placed within the last 30 / 90 days or since 1 January (Asia/Manila). */
  placed?: "30d" | "90d" | "year";
  /** Dashboard-only: narrows to how the order was paid for. */
  paymentMethod?: "cod" | "xendit";
  /** Dashboard-only: relative window off `placed_at`. */
  dateRange?: "today" | "7d" | "30d";
  /** Dashboard-only: exact inclusive Manila calendar range. */
  from?: string;
  to?: string;
  /** Dashboard-only: pending orders eligible for confirmation. */
  confirmationRequired?: boolean;
  /**
   * Dashboard-only: only orders needing a seller action right now — see
   * `isOrderNeedingAttention()`. Overrides `status` when set (attention
   * spans several statuses, so the two aren't combined).
   */
  attentionOnly?: boolean;
  /** Admin-only: narrows to one shop (F-12) — a seller's own list is already shop-scoped by RLS. */
  shopId?: string;
}

/** Overview-hub payload: per-status counts + the 5 most recent orders. */
export interface OrderSummary {
  statusCounts: Record<OrderStatus, number>;
  recentOrders: Order[];
}

/**
 * True when an order needs a seller action right now: it's awaiting
 * confirmation (and isn't blocked on an unpaid online payment — mirrors
 * `OrderStatusControl`'s own `blockedByPayment` gate), or it's a COD order
 * that's already shipped/delivered but the cash hasn't been marked collected
 * yet. Drives the dashboard's "Needs attention" summary and quick filter.
 */
export function isOrderNeedingAttention(order: Pick<Order, "status" | "paymentMethod" | "paymentStatus">): boolean {
  const blockedByPayment = order.paymentMethod === "xendit" && order.paymentStatus !== "paid";
  const needsConfirmation = order.status === "pending" && !blockedByPayment;
  const codAwaitingCollection =
    order.paymentMethod === "cod" &&
    order.paymentStatus === "pending" &&
    (order.status === "shipped" || order.status === "delivered");
  return needsConfirmation || codAwaitingCollection;
}

/**
 * Whether a printed shipping label is relevant for this order — available
 * from `confirmed` (To Pack) onward, so it can double as the picking/packing
 * ticket the seller attaches to the box while packing, through the normal
 * forward flow (`confirmed` → `processing` → `shipped` → `delivered`), plus
 * a `cancelled` order that reached `shipped` first (a failed/returned
 * delivery — `shippedAt` is stamped once and never cleared, so it's the
 * durable signal). A `cancelled` order that never shipped never had a label.
 */
export function isShippingLabelEligible(order: Pick<Order, "status" | "shippedAt">): boolean {
  if (order.status === "cancelled") return order.shippedAt !== null;
  return (
    order.status === "confirmed" ||
    order.status === "processing" ||
    order.status === "shipped" ||
    order.status === "delivered"
  );
}

/**
 * Name to show for an order's buyer on the dashboards. A seller can only read a
 * buyer's profile for orders addressed to them, so `buyerName` can be null for
 * a shop co-member's order; the delivery name captured on the order itself is
 * always readable and is the next-best answer.
 */
export function getBuyerDisplayName(order: Pick<Order, "buyerName" | "shippingAddress">): string {
  return order.buyerName ?? order.shippingAddress?.fullName ?? "Unknown buyer";
}

/** One-line summary of what was bought, e.g. "Vintage Jacket Demin ×2 (Blue / M) +1 more". */
export function summarizeOrderItems(items: OrderItem[]): string {
  const [first, ...rest] = items;
  if (!first) return "No items";
  const label = first.variantLabel ? ` (${first.variantLabel})` : "";
  const more = rest.length > 0 ? ` +${rest.length} more` : "";
  return `${first.productTitle} ×${first.quantity}${label}${more}`;
}
