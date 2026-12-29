"use client";

import { useActionState } from "react";
import { continueCheckout, type BillingFormState } from "@/app/actions/billing";
import { Button } from "@/components/ui/button";

/*
  Continue to payment on an unpaid checkout (phase CARD, D277). A button and
  not a link, because the SifaloPay page expires: the server first checks the
  checkout was not already paid, then opens a fresh page.
*/

const IDLE: BillingFormState = { status: "idle", message: "" };

export function ContinuePayment({ requestId, plan }: { requestId: string; plan: string }) {
  const [state, action, pending] = useActionState(continueCheckout, IDLE);
  return (
    <form action={action} className="mt-3">
      <input type="hidden" name="requestId" value={requestId} />
      <Button type="submit" disabled={pending} aria-busy={pending}>
        {pending ? "Opening the payment page..." : "Continue to payment"}
        <span className="sr-only"> for {plan}</span>
      </Button>
      <p role="alert" className="mt-2 text-[13px] font-medium empty:hidden">
        {state.status === "error" ? state.message : null}
      </p>
    </form>
  );
}
