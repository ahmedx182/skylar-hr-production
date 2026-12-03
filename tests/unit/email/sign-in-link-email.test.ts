import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/env/server", () => ({ getServerEnv: vi.fn() }));

import { buildSignInEmail } from "@/server/email/sign-in-link-email";

describe("buildSignInEmail", () => {
  it("carries the link with no inline image, which new sender domains get filtered for", () => {
    const link = "https://example.com/__/auth/links?oobCode=abc";
    const { html, text } = buildSignInEmail({ purpose: "login", link, toEmail: "a@b.com" });
    expect(html).toContain(link);
    expect(text).toContain(link);
    expect(html).not.toContain("cid:");
  });
});
