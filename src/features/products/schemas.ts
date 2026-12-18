import { z } from "zod";

export const catalogSearchParamsSchema = z.object({
  q: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  category: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  sort: z.enum(["featured", "price-asc", "price-desc", "newest"]).default("featured"),
  stock: z.enum(["all", "in_stock"]).default("all"),
  page: z.coerce.number().int().min(1).max(100).default(1),
});

export type ValidatedCatalogSearchParams = z.infer<typeof catalogSearchParamsSchema>;
