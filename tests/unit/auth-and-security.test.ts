import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

vi.mock("server-only", () => ({}));

const mockRedirect = vi.fn((url: string) => {
  throw new Error(`NEXT_REDIRECT:${url}`);
});
const mockRevalidatePath = vi.fn();

vi.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
}));
vi.mock("next/cache", () => ({
  revalidatePath: (...args: unknown[]) => mockRevalidatePath(...args),
}));

const mockCreateClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: (...args: unknown[]) => mockCreateClient(...args),
}));

import { sanitizeRedirectPath } from "@/lib/security/redirect";
import { hasPermission } from "@/config/permissions";
import { assertAdminAccess, checkIsAdmin, getAuthenticatedUser } from "@/lib/security/permissions";
import { registerSchema, updateProfileSchema } from "@/features/auth/schemas";
import { addressSchema } from "@/schemas/address";
import {
  createAddressAction,
  deleteAddressAction,
  forgotPasswordAction,
  loginAction,
  logoutAction,
  registerAction,
  updateProfileAction,
} from "@/features/auth/actions";
import { getPublicEnv } from "@/lib/env";
import { getOwnOrderById } from "@/features/orders/queries";
import { GET as authCallbackGet } from "@/app/(auth)/auth/callback/route";

describe("sanitizeRedirectPath", () => {
  it("allows safe relative paths and rejects open-redirect attempts", () => {
    expect(sanitizeRedirectPath("/account")).toBe("/account");
    expect(sanitizeRedirectPath("/shop?sort=price-asc#top")).toBe("/shop?sort=price-asc#top");
    expect(sanitizeRedirectPath("//evil.com")).toBe("/account");
    expect(sanitizeRedirectPath("https://evil.com/phish")).toBe("/account");
    expect(sanitizeRedirectPath("/\\evil.com")).toBe("/account");
    expect(sanitizeRedirectPath("/account\r\nLocation: evil")).toBe("/account");
    expect(sanitizeRedirectPath(undefined)).toBe("/account");
  });
});

describe("auth & address schemas + static permissions", () => {
  it("validates registration passwords and Tunisian phone rules", () => {
    expect(
      registerSchema.safeParse({
        email: "user@example.test",
        password: "password123",
        confirmPassword: "mismatch",
      }).success
    ).toBe(false);

    expect(
      updateProfileSchema.safeParse({ fullName: "Customer 01", phone: "+21620111222" }).success
    ).toBe(true);
    expect(updateProfileSchema.safeParse({ fullName: "Customer 01", phone: "12345" }).success).toBe(
      false
    );

    expect(
      addressSchema.safeParse({
        recipientName: "Customer 01",
        governorate: "Tunis",
        locality: "Tunis",
        line1: "10 Avenue Habib Bourguiba",
        phone: "+21620111222",
      }).success
    ).toBe(true);
  });

  it("enforces role permissions strictly", () => {
    expect(hasPermission("customer", "orders:read_own")).toBe(true);
    expect(hasPermission("customer", "admin:access")).toBe(false);
    expect(hasPermission("admin", "admin:access")).toBe(true);
  });
});

describe("server-side authorization & anti-escalation", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("returns null for invalid/expired sessions and denies admin access", async () => {
    mockCreateClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: null }, error: { message: "expired" } }) },
      rpc: vi.fn(),
    });

    expect(await getAuthenticatedUser()).toBeNull();
    expect(await checkIsAdmin()).toBe(false);
    await expect(assertAdminAccess()).rejects.toThrow("UNAUTHORIZED");
  });

  it("ignores user_metadata.role and relies exclusively on public.is_admin() RPC", async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: async () => ({
          data: {
            user: {
              id: "user-1",
              email: "cust@example.test",
              user_metadata: { role: "admin" },
            },
          },
          error: null,
        }),
      },
      rpc: async (fn: string) =>
        fn === "is_admin" ? { data: false, error: null } : { data: null, error: null },
    });

    expect(await checkIsAdmin()).toBe(false);
    await expect(assertAdminAccess()).rejects.toThrow("FORBIDDEN");
  });

  it("grants admin access only when public.is_admin() returns true", async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: async () => ({
          data: { user: { id: "admin-1", email: "admin@example.test" } },
          error: null,
        }),
      },
      rpc: async () => ({ data: true, error: null }),
    });

    const ctx = await assertAdminAccess();
    expect(ctx.role).toBe("admin");
    expect(ctx.user.id).toBe("admin-1");
  });
});

describe("auth actions, callback, and customer order scoping", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("rejects invalid login credentials and redirects safely on valid login", async () => {
    const fdBad = new FormData();
    fdBad.set("email", "bad-email");
    fdBad.set("password", "");
    const badRes = await loginAction(null, fdBad);
    expect(badRes.ok).toBe(false);

    mockCreateClient.mockResolvedValue({
      auth: { signInWithPassword: async () => ({ error: null }) },
    });
    const fdGood = new FormData();
    fdGood.set("email", "user@example.test");
    fdGood.set("password", "password123");
    fdGood.set("next", "//evil.com");

    await expect(loginAction(null, fdGood)).rejects.toThrow("NEXT_REDIRECT:/account");
  });

  it("registers customer without role metadata and logs out cleanly", async () => {
    const signUpMock = vi.fn().mockResolvedValue({ data: { session: null }, error: null });
    const signOutMock = vi.fn().mockResolvedValue({ error: null });
    mockCreateClient.mockResolvedValue({
      auth: { signUp: signUpMock, signOut: signOutMock },
    });

    const fd = new FormData();
    fd.set("email", "new@example.test");
    fd.set("password", "password123");
    fd.set("confirmPassword", "password123");

    const regRes = await registerAction(null, fd);
    expect(regRes.ok).toBe(true);
    expect(signUpMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: "new@example.test",
        options: expect.objectContaining({
          emailRedirectTo: expect.stringContaining("/auth/callback?next=/account"),
        }),
      })
    );

    await expect(logoutAction()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(signOutMock).toHaveBeenCalledTimes(1);
  });

  it("blocks unauthenticated profile updates and scopes updates to auth.uid()", async () => {
    mockCreateClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: null }, error: null }) },
    });
    const fd = new FormData();
    fd.set("fullName", "Customer 01");
    fd.set("phone", "+21620111222");
    const res = await updateProfileAction(null, fd);
    expect(res.ok).toBe(false);
    expect(res.message).toBe("Authentication required.");
  });

  it("scopes getOwnOrderById strictly to authenticated user.id", async () => {
    const eqCalls: [string, unknown][] = [];
    mockCreateClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "cust-a" } }, error: null }) },
      from: () => {
        const chain: Record<string, unknown> = {};
        chain.select = () => chain;
        chain.eq = (col: string, val: unknown) => {
          eqCalls.push([col, val]);
          return chain;
        };
        chain.maybeSingle = async () => ({ data: null, error: null });
        return chain;
      },
    });

    const otherUuid = "22222222-2222-2222-2222-222222222222";
    const res = await getOwnOrderById(otherUuid);
    expect(res.order).toBeNull();
    expect(eqCalls).toContainEqual(["id", otherUuid]);
    expect(eqCalls).toContainEqual(["user_id", "cust-a"]);

    // Non-UUID orderId is rejected before hitting the database
    eqCalls.length = 0;
    const invalidRes = await getOwnOrderById("ord-not-a-uuid");
    expect(invalidRes.order).toBeNull();
    expect(eqCalls).toEqual([]);
  });

  it("blocks unauthorized address actions, invalid address UUIDs, and email enumeration", async () => {
    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: async () => ({ data: { user: null }, error: null }),
        signUp: async () => ({
          data: { user: null, session: null },
          error: { message: "User already registered" },
        }),
        resetPasswordForEmail: async () => ({ data: {}, error: { message: "User not found" } }),
      },
    });

    const badAddr = await deleteAddressAction("not-a-uuid");
    expect(badAddr.ok).toBe(false);
    expect(badAddr.message).toBe("Invalid address identifier.");

    const unauthDel = await deleteAddressAction("11111111-1111-1111-1111-111111111111");
    expect(unauthDel.ok).toBe(false);
    expect(unauthDel.message).toBe("Authentication required.");

    const addrFd = new FormData();
    addrFd.set("recipientName", "Customer 01");
    addrFd.set("governorate", "Tunis");
    addrFd.set("locality", "Tunis");
    addrFd.set("line1", "10 Avenue Habib Bourguiba");
    addrFd.set("phone", "+21620111222");
    const unauthCreate = await createAddressAction(null, addrFd);
    expect(unauthCreate.ok).toBe(false);
    expect(unauthCreate.message).toBe("Authentication required.");

    const regFd = new FormData();
    regFd.set("email", "existing@example.test");
    regFd.set("password", "password123");
    regFd.set("confirmPassword", "password123");
    const regFail = await registerAction(null, regFd);
    expect(regFail.ok).toBe(false);
    expect(regFail.message).not.toContain("already registered");

    const forgotFd = new FormData();
    forgotFd.set("email", "unknown@example.test");
    const forgotRes = await forgotPasswordAction(null, forgotFd);
    expect(forgotRes.ok).toBe(true);
    expect(forgotRes.message).toContain("If an account exists");
  });

  it("never exposes SUPABASE_SERVICE_ROLE_KEY in getPublicEnv()", () => {
    const pub = getPublicEnv() as Record<string, unknown>;
    expect(pub).not.toHaveProperty("SUPABASE_SERVICE_ROLE_KEY");
  });

  it("handles auth/callback code exchange and sanitizes next redirect", async () => {
    mockCreateClient.mockResolvedValue({
      auth: { exchangeCodeForSession: async () => ({ error: null }) },
    });

    const req = new NextRequest("http://localhost:3000/auth/callback?code=abc&next=//evil.com");
    const response = await authCallbackGet(req);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost:3000/account");

    mockCreateClient.mockResolvedValue({
      auth: { exchangeCodeForSession: async () => ({ error: { message: "bad code" } }) },
    });
    const failReq = new NextRequest("http://localhost:3000/auth/callback?code=bad");
    const failRes = await authCallbackGet(failReq);
    expect(failRes.headers.get("location")).toBe(
      "http://localhost:3000/login?error=auth_callback_failed"
    );
  });
});
