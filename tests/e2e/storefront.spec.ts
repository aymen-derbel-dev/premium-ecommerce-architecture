import { expect, test } from "@playwright/test";

test.describe("Storefront foundation & milestones A-F", () => {
  test("homepage, health endpoint, and desktop/tablet/mobile overflow checks", async ({
    page,
    request,
  }) => {
    const healthResponse = await request.get("/api/health");
    expect(healthResponse.status()).toBe(200);
    const healthJson = (await healthResponse.json()) as { ok: boolean; status: string };
    expect(healthJson.ok).toBe(true);
    expect(healthJson.status).toBe("healthy");

    const consoleErrors: string[] = [];
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        consoleErrors.push(msg.text());
      }
    });

    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Browse Catalog" })).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(() => {
      return document.documentElement.scrollWidth > document.documentElement.clientWidth;
    });
    expect(hasHorizontalOverflow).toBe(false);
    expect(consoleErrors).toEqual([]);
  });

  test("catalog, gallery, variants, cart, wishlist, and checkout auth gate", async ({ page }) => {
    await page.goto("/shop");
    await expect(page.getByRole("heading", { level: 1, name: "Catalog" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Product 01/ })).toBeVisible();
    await expect(page.getByText(/Contact on WhatsApp/i).first()).toBeVisible();
    await expect(page.getByText(/20\.000/)).toHaveCount(0);

    await page.goto("/categories/category-a");
    await expect(page.getByRole("heading", { level: 1, name: "Category A" })).toBeVisible();

    await page.goto("/shop/product-01");
    await expect(page.getByRole("heading", { level: 1, name: "Product 01" })).toBeVisible();
    await expect(page.getByText(/Price discussed on WhatsApp/i)).toBeVisible();
    await expect(page.getByText(/20\.000/)).toHaveCount(0);
    await expect(page.getByRole("tab", { name: "Detail" })).toBeVisible();
    await page.getByRole("tab", { name: "Detail" }).click();

    await page.getByRole("button", { name: /Save/i }).click();
    await page.getByRole("button", { name: /Add to cart/i }).click();
    await expect(page.getByText(/Item added to your inquiry list/i)).toBeVisible();

    await page.goto("/wishlist");
    await expect(page.getByRole("heading", { level: 1, name: "Wishlist" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Product 01" })).toBeVisible();

    await page.goto("/cart");
    await expect(page.getByRole("heading", { level: 1, name: "Shopping Cart" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Product 01" })).toBeVisible();
    await page.getByRole("link", { name: /Proceed to Checkout/i }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Checkout" })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Sign in required/i })).toBeVisible();
  });

  test("tablet and mobile viewports have zero horizontal overflow", async ({ page }) => {
    for (const vp of [
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      for (const route of ["/", "/shop", "/shop/product-01", "/cart", "/login"]) {
        await page.goto(route);
        const hasHorizontalOverflow = await page.evaluate(() => {
          return document.documentElement.scrollWidth > document.documentElement.clientWidth;
        });
        expect(hasHorizontalOverflow, `Overflow on ${route} at ${vp.width}x${vp.height}`).toBe(
          false
        );
      }
    }
  });
});
