// Local-only test logins, created by auth.setup.ts through scripts/create-admin.mts.
export const ACCOUNTS = {
  owner: { email: "owner@evo.test", password: "evo-owner-test-pass" },
  staff: { email: "staff@evo.test", password: "evo-staff-test-pass" },
  none: { email: "customer@evo.test", password: "evo-customer-test-pass" },
} as const;
export const OWNER_STATE = "e2e/.auth/owner.json";
