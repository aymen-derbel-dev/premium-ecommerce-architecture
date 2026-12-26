import { expect, test } from "@playwright/test";

test.describe("Admin access control & protected routes", () => {
  const adminRoutes = [
    "/admin",
    "/admin/products",
    "/admin/products/new",
    "/admin/categories",
    "/admin/inventory",
    "/admin/orders",
    "/admin/orders/new",
    "/admin/inquiries",
    "/admin/coupons",
    "/admin/customers",
    "/admin/analytics",
    "/admin/settings",
  ];

  test("unauthenticated visitors are redirected to /login from all admin routes", async ({
    page,
  }) => {
    test.setTimeout(90_000);
    for (const route of adminRoutes) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/login/);
    }
  });
});
