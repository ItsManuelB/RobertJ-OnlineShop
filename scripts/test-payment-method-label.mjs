import assert from "node:assert/strict";
import test from "node:test";

import { paymentMethodLabel } from "../src/features/orders/utils/payment-method-label.ts";

function payment(paymentMethodType, status, paymentChannel = null) {
  return { paymentMethodType, status, paymentChannel };
}

test("COD stays labeled Cash on Delivery before collection", () => {
  assert.equal(paymentMethodLabel("cod", null), "Cash on Delivery");
});

test("a collected COD payment is not mislabeled as an online payment", () => {
  assert.equal(paymentMethodLabel("cod", payment("cod", "paid")), "Cash on Delivery");
});

test("Xendit remains an online payment when no payment row is available", () => {
  assert.equal(paymentMethodLabel("xendit", null), "Online Payment");
});

test("pending Xendit invoices show the actual selected channel", () => {
  assert.equal(paymentMethodLabel("xendit", payment("xendit", "pending", "GCASH")), "Online Payment (GCash)");
});

test("paid Xendit invoices show the confirmed channel", () => {
  assert.equal(paymentMethodLabel("xendit", payment("xendit", "paid", "PAYMAYA")), "Paid via Maya");
});

test("failed Xendit invoices retain the method while status stays separate", () => {
  assert.equal(paymentMethodLabel("xendit", payment("xendit", "failed", "CARD")), "Online Payment (Card)");
});
