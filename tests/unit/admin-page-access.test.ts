import { beforeEach, describe, expect, it, vi } from "vitest";

const { mockRedirect, mockCreateClient } = vi.hoisted(() => ({
  mockRedirect: vi.fn((url: string) => {
    const err = new Error(`NEXT_REDIRECT:${url}`);
    throw err;
  }),
  mockCreateClient: vi.fn(),
}));

vi.mock("server-only", () => ({}));
vi.mock("react", async () => {
  const actual = await vi.importActual<typeof import("react")>("react");
  return {
    ...actual,
    cache: <T extends (...args: never[]) => unknown>(fn: T) => fn,
  };
});
vi.mock("next/navigation", () => ({
  redirect: mockRedirect,
}));
vi.mock("@/lib/supabase/server", () => ({
  createClient: mockCreateClient,
}));

import { assertAdminAccess, requireAdminPageAccess } from "@/lib/security/permissions";
import AdminDashboardPage from "@/app/(admin)/admin/page";

describe("Admin page access & concurrent RSC guard (Prompt 10E.2)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("redirects unauthenticated visitors cleanly without calling is_admin() or throwing UNAUTHORIZED", async () => {
    const rpcMock = vi.fn();
    mockCreateClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: null }, error: null }) },
      rpc: rpcMock,
    });

    await expect(requireAdminPageAccess("/admin/orders")).rejects.toThrow(
      "NEXT_REDIRECT:/login?next=%2Fadmin%2Forders"
    );
    await expect(AdminDashboardPage()).rejects.toThrow("NEXT_REDIRECT:/login?next=%2Fadmin");
    expect(rpcMock).not.toHaveBeenCalled();

    // Direct DAL/Action guard still throws UNAUTHORIZED independently
    await expect(assertAdminAccess()).rejects.toThrow("UNAUTHORIZED");
  });

  it("returns false for authenticated non-admins so AdminLayout renders Access Denied without FORBIDDEN errors", async () => {
    const fromMock = vi.fn();
    mockCreateClient.mockResolvedValue({
      auth: { getUser: async () => ({ data: { user: { id: "cust-1" } }, error: null }) },
      rpc: vi.fn().mockResolvedValue({ data: false, error: null }),
      from: fromMock,
    });

    await expect(requireAdminPageAccess("/admin")).resolves.toBe(false);
    await expect(AdminDashboardPage()).resolves.toBeNull();
    expect(fromMock).not.toHaveBeenCalled();

    // Direct DAL/Action guard still throws FORBIDDEN independently
    await expect(assertAdminAccess()).rejects.toThrow("FORBIDDEN");
  });

  it("returns true for authenticated admins and allows AdminDashboardPage to query summary", async () => {
    const emptyQuery = {
      select: vi.fn().mockReturnThis(),
      is: vi.fn().mockResolvedValue({ data: [], error: null }),
      eq: vi.fn().mockResolvedValue({ count: 0, error: null }),
      order: vi.fn().mockReturnThis(),
      limit: vi.fn().mockResolvedValue({ data: [], error: null }),
      then: undefined,
    };

    mockCreateClient.mockResolvedValue({
      auth: {
        getUser: async () => ({ data: { user: { id: "admin-1" } }, error: null }),
      },
      rpc: vi.fn().mockResolvedValue({ data: true, error: null }),
      from: vi.fn((table: string) => {
        if (table === "orders") {
          return {
            select: vi.fn((cols: string) => {
              if (cols === "id, status") {
                return Promise.resolve({ data: [], error: null });
              }
              return emptyQuery;
            }),
          };
        }
        if (table === "categories") {
          return {
            select: vi.fn().mockResolvedValue({ count: 0, error: null }),
          };
        }
        if (table === "inventory_items") {
          return {
            select: vi.fn().mockResolvedValue({ data: [], error: null }),
          };
        }
        return emptyQuery;
      }),
    });

    await expect(requireAdminPageAccess("/admin")).resolves.toBe(true);
    const element = await AdminDashboardPage();
    expect(element).not.toBeNull();
    await expect(assertAdminAccess()).resolves.toMatchObject({ role: "admin" });
  });
});
