"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { RJ_CARD, THEMED_CARD } from "@/components/ui/card";
import { ErrorState } from "@/components/feedback/ErrorState";
import { recordOrderDeliveryProofAction } from "@/features/orders/actions/order.actions";
import type { OrderDeliveryProof } from "@/features/orders/types/order.types";
import { formatDateTime } from "@/lib/utils/date";
import { cn } from "@/lib/utils/cn";

export interface DeliveryProofCardProps {
  orderId: string;
  delivered: boolean;
  proof: OrderDeliveryProof | null;
  /** Buyer gets read-only proof; dashboard seller/admin can record it. */
  canRecord?: boolean;
  themed?: boolean;
}

/** A recipient-name acknowledgment and database-stamped capture time. */
export function DeliveryProofCard({
  orderId,
  delivered,
  proof,
  canRecord = false,
  themed = false,
}: DeliveryProofCardProps) {
  const [recipientName, setRecipientName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const surface = themed ? THEMED_CARD : RJ_CARD;
  const ink = themed ? "text-foreground" : "text-rj-black";
  const muted = themed ? "text-muted-foreground" : "text-rj-gray-600";

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await recordOrderDeliveryProofAction(orderId, recipientName.trim());
      if (!result.success) {
        setError(result.error);
        return;
      }
      setRecipientName("");
    });
  }

  if (!proof && !canRecord) return null;

  return (
    <section aria-label="Proof of delivery" className={cn(surface, "p-5")}>
      <h2 className={cn("text-[10px] font-bold uppercase tracking-[0.3em]", muted)}>
        Proof of delivery
      </h2>
      {proof ? (
        <dl className="mt-3 grid gap-2 text-sm">
          <div>
            <dt className={cn("text-xs", muted)}>Received by</dt>
            <dd className={cn("font-semibold", ink)}>{proof.recipientName}</dd>
          </div>
          <div>
            <dt className={cn("text-xs", muted)}>Recorded</dt>
            <dd className={ink}>{formatDateTime(proof.recordedAt)}</dd>
          </div>
        </dl>
      ) : canRecord && delivered ? (
        <>
          <p className={cn("mt-2 text-sm", muted)}>
            Record the name of the person who accepted this delivery. The system will timestamp this entry.
          </p>
          {error ? <div className="mt-3"><ErrorState title="Could not record proof" message={error} /></div> : null}
          <form className="mt-3 flex flex-col gap-3 sm:flex-row" onSubmit={submit}>
            <label className="sr-only" htmlFor={`delivery-recipient-${orderId}`}>Recipient name</label>
            <input
              id={`delivery-recipient-${orderId}`}
              value={recipientName}
              onChange={(event) => setRecipientName(event.target.value)}
              maxLength={120}
              required
              autoComplete="off"
              placeholder="Recipient name"
              className="h-10 min-w-0 flex-1 rounded-md border border-border bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/30"
            />
            <Button type="submit" variant="primary" size="rjSm" isLoading={isPending} disabled={!recipientName.trim()}>
              Record proof
            </Button>
          </form>
        </>
      ) : (
        <p className={cn("mt-2 text-sm", muted)}>Proof can be recorded after the order is marked delivered.</p>
      )}
    </section>
  );
}
