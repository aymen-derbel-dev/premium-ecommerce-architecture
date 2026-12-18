import { expect, test } from "@playwright/test";

test.describe("Cart & checkout boundary", () => {
  test("unauthenticated checkout prompts user to sign in while preserving cart estimate", async ({
    page,
  }) => {
    await page.goto("/shop/product-01");
    await page.getByRole("button", { name: /Add to cart/i }).click();
    await page.goto("/cart");
    await expect(page.getByRole("link", { name: "Product 01" })).toBeVisible();

    await page.getByRole("link", { name: /Proceed to Checkout/i }).click();
    await expect(page).toHaveURL(/\/checkout/);
    await expect(page.getByRole("heading", { name: /Sign in required/i })).toBeVisible();
    await expect(page.getByRole("link", { name: /Sign in to Checkout/i })).toBeVisible();
  });
});
