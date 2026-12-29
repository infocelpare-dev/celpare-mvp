"use client";

import { useActionState } from "react";
import { buyPlan, type BillingFormState } from "@/app/actions/billing";
import { Button } from "@/components/ui/button";

/*
  One tap to the payment page (phase CARD, D278). No form: the name and email
  come from the account and the price from the database. A button and not a
  link, so nothing is loaded or created until it is pressed. A problem is shown
  right under the button that caused it.
*/

const IDLE: BillingFormState = { status: "idle", message: "" };

export function BuyButton({
  kind,
  plan,
  period,
  toolId,
  test = false,
  variant,
  className,
  describedBy,
  children,
}: {
  kind: string;
  plan: string;
  period: string;
  toolId?: string;
  /* A SifaloPay staging payment with a test card. The server lets only the founder. */
  test?: boolean;
  variant?: "outline";
  className?: string;
  describedBy?: string;
  children: React.ReactNode;
}) {
  const [state, action, pending] = useActionState(buyPlan, IDLE);
  return (
    <form action={action} className={className}>
      <input type="hidden" name="kind" value={kind} />
      <input type="hidden" name="plan" value={plan} />
      <input type="hidden" name="period" value={period} />
      {toolId ? <input type="hidden" name="toolId" value={toolId} /> : null}
      {test ? <input type="hidden" name="test" value="on" /> : null}
      <Button
        type="submit"
        variant={variant}
        className="w-full"
        disabled={pending}
        aria-busy={pending}
        aria-describedby={describedBy}
      >
        {pending ? "Opening the payment page..." : children}
      </Button>
      <p role="alert" className="mt-2 text-[13px] font-medium empty:hidden">
        {state.status === "error" ? state.message : null}
      </p>
    </form>
  );
}
