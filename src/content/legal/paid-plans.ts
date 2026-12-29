import type { Doc } from "../types";
import { OPERATOR } from "../operator";

/*
  Paid Plans Terms, version 1.3 (phase CARD, 2026-12-29). Paid plans are paid by
  card on a SifaloPay page (D277); the plan switches on when SifaloPay confirms
  the payment to our server. Crypto (D256, version 1.2) is no longer used.
  Nothing renews by itself (no card is stored), an ended plan returns to Free on
  its end date (D240), and the refund window is 24 hours (D243, the founder's
  rule, superseding D208's 14 days). Prices are not repeated here; the pricing
  page reads them from src/lib/pricing/plans.ts, so they cannot drift.
*/

export const paidPlans: Doc = {
  slug: "paid-plans",
  title: "Paid Plans Terms",
  description: "How Celpare's paid plans for individuals and developers are paid for by card, started, ended and refunded.",
  version: "1.3",
  effective: "2026-12-29",
  summary: [
    "You pay for a plan with a debit or credit card on a SifaloPay page, and your plan starts by itself once the payment is confirmed.",
    "Plans do not renew automatically. When a plan ends, your account returns to the Free plan unless you have paid for the next period.",
    "You can ask for a full refund within 24 hours of the payment being confirmed. After that, payments are not refunded except where the law requires it.",
  ],
  sections: [
    {
      id: "how",
      heading: "1. How buying a plan works",
      blocks: [
        {
          list: [
            "Choose a plan on the [pricing page](/pricing), and you are taken to a payment page run by SifaloPay, our payment provider.",
            "You pay with a debit or credit card, or with one of the mobile money services the page offers. You type your card details on SifaloPay's page. Celpare never sees or keeps your card number.",
            "When SifaloPay confirms the payment to us, your plan switches on by itself and we email you. This usually takes moments. We never switch a plan on from a screenshot, a forwarded email or a message saying a payment was made.",
            "If a payment does not match the plan, or you pay twice for the same thing, we contact you and refund what should not have been taken.",
            "A declined or unfinished payment does not start a plan. You can try again, or leave it.",
          ],
        },
        "Celpare never asks for card details or payment screenshots by email, chat or message. If someone does, it is not us. Report it to " +
          `[${OPERATOR.contact}](mailto:${OPERATOR.contact}).`,
      ],
    },
    {
      id: "prices",
      heading: "2. Prices and what a plan includes",
      blocks: [
        "Prices are in US dollars and are shown on the pricing page with what each plan includes. If your card is in another currency, your bank converts the price and may add its own fee. Yearly prices, where offered, are paid once for twelve months.",
        "Usage on paid plans is described relative to other plans. Limits are applied fairly to keep Celpare working for everyone and are shown in the app.",
      ],
    },
    {
      id: "period",
      heading: "3. When a plan starts and ends",
      blocks: [
        {
          list: [
            "A plan starts when we confirm your payment and runs for the period you paid for: one month or one year.",
            "Plans do not renew automatically, and nothing is kept on file to charge you. We remind you in your notifications before a plan ends. To keep a plan, pay for the next period before it ends; a renewal paid before the end date adds a full period after it.",
            "When a plan ends without a renewal, your account returns to the Free plan that day. Nothing you created is deleted, but the limits of the Free plan apply, and items over those limits become read only.",
            "If we change the price of a plan, the new price applies only to payments started after the change.",
          ],
        },
      ],
    },
    {
      id: "refunds",
      heading: "4. Refunds",
      blocks: [
        {
          list: [
            "Within 24 hours of the payment being confirmed, you can ask for a full refund for any reason. The plan ends when the refund is made.",
            "After that, payments are not refunded for the rest of a period, except where the law requires it or where Celpare could not provide the plan.",
            "If we close your account for breaking the [Terms](/legal/terms), the current period is not refunded.",
          ],
        },
        `Ask for a refund at [${OPERATOR.contact}](mailto:${OPERATOR.contact}) from the address on your account. Refunds go back to the card or mobile money account you paid with, for the full US dollar price. Your bank decides how long it takes to show. Consumer rights under Kenyan law, and under the law where you live, are not affected.`,
      ],
    },
    {
      id: "records",
      heading: "5. Billing records",
      blocks: [
        "We keep each payment, its SifaloPay reference and how it was paid (for example, by card) as a financial record, including after you delete your account, for as long as the law requires us to keep accounting records. The [Privacy Policy](/legal/privacy) explains what this includes.",
      ],
    },
    {
      id: "changes",
      heading: "6. Changes to plans",
      blocks: [
        "We may change what plans include. If a change materially reduces what you paid for, we tell you in advance and you can ask for a refund of the unused part of the period.",
      ],
    },
  ],
  changes: [
    { version: "1.3", date: "2026-12-29", note: "Plans are paid by card through SifaloPay. Crypto and NOWPayments are no longer used. Refunds go back to the card or account you paid with." },
    { version: "1.2", date: "2026-11-10", note: "Plans are paid in BTC, ETH, BNB, XRP or USDT through NOWPayments and switch on when the payment is confirmed. Payoneer is no longer used. How part payments, expired payment pages, fees and refunds in USDT work." },
    { version: "1.1", date: "2026-11-07", note: "Plans are sold by invoice through Payoneer and do not renew automatically. The refund window is 24 hours from the confirmed payment. Billing records section added." },
    { version: "1.0", date: "2026-10-07", note: "First version, before paid plans open." },
  ],
};
