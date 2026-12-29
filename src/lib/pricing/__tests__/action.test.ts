import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolvePlanAction } from "../action";
import { INDIVIDUAL_PLANS, DEVELOPER_PLANS } from "../plans";

const [free, pro, premium] = INDIVIDUAL_PLANS;
const [devFree, devPro] = DEVELOPER_PLANS;

describe("resolvePlanAction", () => {
  it("sends a signed out visitor to sign in on Free, and Coming soon on a paid plan", () => {
    const base = {
      plans: INDIVIDUAL_PLANS,
      signedIn: false,
      currentId: null,
      billingOpen: false,
    };
    assert.equal(resolvePlanAction({ ...base, plan: free, index: 0 }), "sign-in");
    assert.equal(resolvePlanAction({ ...base, plan: pro, index: 1 }), "coming-soon");
  });

  it("marks the plan you are on, and a cheaper one as included", () => {
    const base = {
      plans: INDIVIDUAL_PLANS,
      signedIn: true,
      currentId: "premium",
      billingOpen: false,
    };
    assert.equal(resolvePlanAction({ ...base, plan: premium, index: 2 }), "current");
    assert.equal(resolvePlanAction({ ...base, plan: pro, index: 1 }), "included");
    assert.equal(resolvePlanAction({ ...base, plan: free, index: 0 }), "included");
  });

  it("opens a request only when billing is open", () => {
    const base = {
      plans: INDIVIDUAL_PLANS,
      signedIn: true,
      currentId: "free",
      billingOpen: true,
    };
    assert.equal(resolvePlanAction({ ...base, plan: free, index: 0 }), "current");
    assert.equal(resolvePlanAction({ ...base, plan: pro, index: 1 }), "request");
  });

  it("does not call a non developer current on the developer Free plan", () => {
    const base = {
      plans: DEVELOPER_PLANS,
      signedIn: true,
      currentId: null,
      billingOpen: false,
      needsDeveloperMode: true,
    };
    assert.equal(resolvePlanAction({ ...base, plan: devFree, index: 0 }), "developer-setup");
    assert.equal(resolvePlanAction({ ...base, plan: devPro, index: 1 }), "coming-soon");
    assert.equal(
      resolvePlanAction({ ...base, plan: devPro, index: 1, billingOpen: true }),
      "developer-setup",
    );
  });
});
