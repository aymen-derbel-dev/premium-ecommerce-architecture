import { expect, test } from "@playwright/test";

test.describe("Authentication & protected route boundaries", () => {
  test("unauthenticated visitors are redirected from /account and /admin to /login", async ({
    page,
  }) => {
    await page.goto("/account");
    await expect(page).toHaveURL(/\/login\?next=(?:%2F|\/)account/);
    await expect(page.getByRole("heading", { name: /Sign in/i })).toBeVisible();

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=(?:%2F|\/)admin/);
  });

  test("auth pages render cleanly with zero horizontal overflow", async ({ page }) => {
    for (const route of ["/login", "/register", "/forgot-password", "/verify-email"]) {
      await page.goto(route);
      const hasOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth;
      });
      expect(hasOverflow, `Overflow on ${route}`).toBe(false);
    }
  });
});
