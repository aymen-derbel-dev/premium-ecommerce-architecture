import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

const mockCreateClient = vi.fn();
vi.mock("@/lib/supabase/server", () => ({
  createClient: (...args: unknown[]) => mockCreateClient(...args),
}));

import { getCatalogProducts, getProductBySlug } from "@/features/products/queries";

function makeSupabaseMock(
  handlers: Record<string, () => Promise<{ data: unknown; error: unknown }>>,
  onSelect?: (table: string, columns: string) => void
) {
  return {
    from: (table: string) => {
      const chain: Record<string, unknown> = {};
      const exec = () =>
        handlers[table] ? handlers[table]() : Promise.resolve({ data: [], error: null });
      chain.select = (columns: string) => {
        onSelect?.(table, columns);
        return chain;
      };
      for (const m of ["eq", "is", "order", "in"]) {
        chain[m] = () => chain;
      }
      chain.maybeSingle = exec;
      chain.then = (resolve: (v: unknown) => void, reject: (e: unknown) => void) =>
        exec().then(resolve, reject);
      return chain;
    },
  };
}

describe("product queries compatibility & error handling", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.clearAllMocks();
  });

  it("never selects nonexistent short_description and derives shortDescription from description", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const selectedColumns: { table: string; columns: string }[] = [];

    mockCreateClient.mockResolvedValue(
      makeSupabaseMock(
        {
          categories: async () => ({ data: [], error: null }),
          products: async () => ({
            data: [
              {
                id: "p1",
                name: "Product 01",
                slug: "product-01",
                description: "   Prototype Product 01 description text.   ",
                product_type: "physical",
                base_price_minor: 20000,
                currency_code: "TND",
                created_at: "2026-01-01T00:00:00Z",
                product_categories: [],
                product_variants: [
                  {
                    id: "v1",
                    product_id: "p1",
                    sku: "SKU-0001",
                    title: "Size S",
                    options: {},
                    price_minor: 20000,
                    currency_code: "TND",
                    requires_shipping: true,
                    is_active: true,
                    deleted_at: null,
                  },
                ],
              },
            ],
            error: null,
          }),
          product_variant_stock_status: async () => ({
            data: [{ variant_id: "v1", stock_status: "in_stock" }],
            error: null,
          }),
        },
        (table, columns) => selectedColumns.push({ table, columns })
      )
    );

    const catalog = await getCatalogProducts();
    expect(catalog.items[0]?.shortDescription).toBe("Prototype Product 01 description text.");
    expect(catalog.items[0]?.overallStockStatus).toBe("in_stock");

    const productsSelect = selectedColumns.find((s) => s.table === "products")?.columns ?? "";
    expect(productsSelect).not.toContain("short_description");
    expect(productsSelect).toContain("description");
  });

  it("throws on unexpected database errors in production instead of returning an empty catalog", async () => {
    vi.stubEnv("NODE_ENV", "production");
    mockCreateClient.mockResolvedValue(
      makeSupabaseMock({
        categories: async () => ({ data: [], error: null }),
        products: async () => ({
          data: null,
          error: { code: "08006", message: "connection failure" },
        }),
        product_variant_stock_status: async () => ({ data: [], error: null }),
      })
    );

    await expect(getCatalogProducts()).rejects.toThrow("connection failure");
  });

  it("returns dataSource 'unavailable' in production when catalog tables are not yet migrated", async () => {
    vi.stubEnv("NODE_ENV", "production");
    mockCreateClient.mockResolvedValue(
      makeSupabaseMock({
        categories: async () => ({
          data: null,
          error: { code: "PGRST205", message: "Could not find the table" },
        }),
        products: async () => ({
          data: null,
          error: { code: "PGRST205", message: "Could not find the table" },
        }),
        product_variant_stock_status: async () => ({ data: [], error: null }),
      })
    );

    const result = await getCatalogProducts();
    expect(result.dataSource).toBe("unavailable");
    expect(result.items).toEqual([]);
  });

  it("throws on unexpected stock-query errors instead of marking products out_of_stock", async () => {
    vi.stubEnv("NODE_ENV", "production");
    mockCreateClient.mockResolvedValue(
      makeSupabaseMock({
        categories: async () => ({ data: [], error: null }),
        products: async () => ({
          data: [
            {
              id: "p1",
              name: "Product 01",
              slug: "product-01",
              description: null,
              product_type: "physical",
              base_price_minor: 2000,
              currency_code: "TND",
              created_at: "2026-01-01T00:00:00Z",
              product_categories: [],
              product_variants: [
                {
                  id: "v1",
                  product_id: "p1",
                  sku: "SKU-0001",
                  title: "Size S",
                  options: {},
                  price_minor: 2000,
                  currency_code: "TND",
                  requires_shipping: true,
                  is_active: true,
                  deleted_at: null,
                },
              ],
            },
          ],
          error: null,
        }),
        product_variant_stock_status: async () => ({
          data: null,
          error: { code: "57014", message: "statement timeout" },
        }),
      })
    );

    await expect(getCatalogProducts()).rejects.toThrow("statement timeout");
  });

  it("marks stockStatus as 'unavailable' (not 'out_of_stock') when stock view is missing in getProductBySlug", async () => {
    vi.stubEnv("NODE_ENV", "production");
    const selectedColumns: { table: string; columns: string }[] = [];

    mockCreateClient.mockResolvedValue(
      makeSupabaseMock(
        {
          products: async () => ({
            data: {
              id: "p1",
              name: "Product 01",
              slug: "product-01",
              description: "Product 01 detail text.",
              product_type: "physical",
              base_price_minor: 2000,
              currency_code: null,
              created_at: "2026-01-01T00:00:00Z",
              product_categories: [],
              product_variants: [
                {
                  id: "v1",
                  product_id: "p1",
                  sku: "SKU-0001",
                  title: "Size S",
                  options: {},
                  price_minor: 2000,
                  currency_code: null,
                  requires_shipping: true,
                  is_active: true,
                  deleted_at: null,
                },
              ],
            },
            error: null,
          }),
          product_variant_stock_status: async () => ({
            data: null,
            error: { code: "42P01", message: "relation does not exist" },
          }),
        },
        (table, columns) => selectedColumns.push({ table, columns })
      )
    );

    const res = await getProductBySlug("product-01");
    expect(res.product?.variants[0]?.stockStatus).toBe("unavailable");
    expect(res.product?.overallStockStatus).toBe("unavailable");
    expect(res.product?.shortDescription).toBe("Product 01 detail text.");

    const productsSelect = selectedColumns.find((s) => s.table === "products")?.columns ?? "";
    expect(productsSelect).not.toContain("short_description");
  });
});
