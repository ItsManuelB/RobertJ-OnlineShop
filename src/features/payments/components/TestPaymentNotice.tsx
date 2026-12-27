/** Shown wherever a shopper can choose or finish an online payment while Xendit is in test mode. */
export function TestPaymentNotice() {
  return (
    <p role="note" className="rounded-xl border border-rj-gold bg-rj-gold/15 px-4 py-3 text-sm text-rj-black">
      <strong className="font-semibold">Online payments are in test mode.</strong> No money is taken. For a real order,
      choose Cash on Delivery.
    </p>
  );
}
