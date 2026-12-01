import type { Payment } from "@/features/payments/types/payment.types";

const CHANNEL_LABELS: Record<string, string> = {
  GCASH: "GCash",
  PAYMAYA: "Maya",
  CARD: "Card",
};

/**
 * The order's recorded checkout method is authoritative when there is not yet
 * a payment row (or its read failed). A COD collection row also identifies
 * COD directly. Payment status is shown separately by the invoice/order UI.
 */
export function paymentMethodLabel(
  orderPaymentMethod: "cod" | "xendit",
  activePayment: Payment | null,
): string {
  if (orderPaymentMethod === "cod" || activePayment?.paymentMethodType === "cod") {
    return "Cash on Delivery";
  }

  if (!activePayment) return "Online Payment";

  const channel = activePayment.paymentChannel
    ? (CHANNEL_LABELS[activePayment.paymentChannel] ?? activePayment.paymentChannel)
    : null;
  if (activePayment.status === "paid") {
    return `Paid via ${channel ?? "Online Payment"}`;
  }
  return channel ? `Online Payment (${channel})` : "Online Payment";
}
