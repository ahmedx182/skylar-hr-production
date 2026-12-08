import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ get: vi.fn(), isPlatformAdminEmail: vi.fn() }));

vi.mock("@/lib/firebase/admin", () => ({
  adminDb: () => ({ collection: () => ({ doc: () => ({ get: mocks.get }) }) }),
}));
vi.mock("@/server/auth/platform-admin-email", () => ({
  isPlatformAdminEmail: mocks.isPlatformAdminEmail,
  normalizeEmail: (email: string) => email.trim().toLowerCase(),
}));

import { isSkylarStaffEmail } from "@/server/auth/hr-advisor-email";

const advisorDoc = (exists: boolean, revoked = false) => ({ exists, get: () => revoked });

describe("isSkylarStaffEmail", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.get.mockResolvedValue(advisorDoc(false));
    mocks.isPlatformAdminEmail.mockResolvedValue(false);
  });

  it("admits a super admin who is not an HR advisor", async () => {
    mocks.isPlatformAdminEmail.mockResolvedValue(true);
    await expect(isSkylarStaffEmail("etsang@skylarconsulting.com", true)).resolves.toBe(true);
  });

  it("admits an HR advisor who is not a super admin", async () => {
    mocks.get.mockResolvedValue(advisorDoc(true));
    await expect(isSkylarStaffEmail("advisor@skylar.us", true)).resolves.toBe(true);
  });

  it("refuses an email that is neither", async () => {
    await expect(isSkylarStaffEmail("nobody@example.com", true)).resolves.toBe(false);
  });

  it("refuses a revoked advisor who is not a super admin", async () => {
    mocks.get.mockResolvedValue(advisorDoc(true, true));
    await expect(isSkylarStaffEmail("advisor@skylar.us", true)).resolves.toBe(false);
  });

  it("never admits an unverified email", async () => {
    mocks.isPlatformAdminEmail.mockImplementation(async (_e: string, verified: boolean) => verified);
    await expect(isSkylarStaffEmail("etsang@skylarconsulting.com", false)).resolves.toBe(false);
  });
});
