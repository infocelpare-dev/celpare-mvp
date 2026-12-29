import type { PricingPlan } from "./plans";

/*
  Which button a plan card shows. Shared by /pricing and /plans so the two
  cannot drift.

  Payments are not a click until billing is open. A paid plan then says
  Coming soon rather than opening a checkout that is not there. Signed out,
  Free opens sign in. Signed in, the plan you are on says Current plan and a
  cheaper one says it is included.

  Developer cards for someone without Developer Mode do not pretend they are
  on the developer Free plan. Free asks them to turn the mode on. A paid
  developer plan stays Coming soon until billing is open, then asks for
  Developer Mode first, because the purchase is for a developer account.
*/
export type PlanAction =
  | "current"
  | "included"
  | "sign-in"
  | "coming-soon"
  | "request"
  | "developer-setup";

export function resolvePlanAction(input: {
  plan: PricingPlan;
  index: number;
  plans: PricingPlan[];
  signedIn: boolean;
  currentId: string | null;
  billingOpen: boolean;
  needsDeveloperMode?: boolean;
}): PlanAction {
  const paid = input.plan.monthlyCents > 0;
  if (!input.signedIn) return !paid || input.billingOpen ? "sign-in" : "coming-soon";
  if (input.needsDeveloperMode) {
    if (!paid) return "developer-setup";
    return input.billingOpen ? "developer-setup" : "coming-soon";
  }
  if (input.currentId && input.plan.id === input.currentId) return "current";
  const currentIndex = input.plans.findIndex((x) => x.id === input.currentId);
  if (currentIndex > input.index) return "included";
  return input.billingOpen ? "request" : "coming-soon";
}
