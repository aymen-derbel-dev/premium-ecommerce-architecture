import { z } from "zod";
import { internationalPhoneRegex } from "@/features/auth/schemas";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const CURRENCY_REGEX = /^[A-Z]{3}$/;

export const adminPaginationSchema = z.object({
  q: z
    .string()
    .trim()
    .max(120)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : undefined)),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

export const adminCategorySchema = z.object({
  id: z.string().regex(UUID_REGEX, "Invalid category ID.").optional(),
  name: z.string().trim().min(2, "Category name is required.").max(120),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug is required.")
    .max(120)
    .regex(SLUG_REGEX, "Slug must contain lowercase letters, numbers, and hyphens only."),
  description: z
    .string()
    .trim()
    .max(1000)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  isActive: z.boolean().default(true),
  sortOrder: z.coerce.number().int().min(-9999).max(9999).default(0),
});

export const adminProductSchema = z.object({
  id: z.string().regex(UUID_REGEX, "Invalid product ID.").optional(),
  name: z.string().trim().min(2, "Product name is required.").max(160),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .min(2, "Slug is required.")
    .max(160)
    .regex(SLUG_REGEX, "Slug must contain lowercase letters, numbers, and hyphens only."),
  description: z
    .string()
    .trim()
    .max(4000)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  productType: z.enum(["physical", "digital"]).default("physical"),
  status: z.enum(["draft", "active", "archived"]).default("draft"),
  currencyCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(CURRENCY_REGEX, "Enter a valid 3-letter ISO currency code."),
  basePriceMinor: z.coerce
    .number()
    .int("Price must be an integer in minor units.")
    .min(0, "Price cannot be negative.")
    .max(100_000_000),
  categoryIds: z.array(z.string().regex(UUID_REGEX)).max(20).default([]),
});

export const adminProductStatusSchema = z.object({
  productId: z.string().regex(UUID_REGEX, "Invalid product ID."),
  status: z.enum(["draft", "active", "archived"]),
});

export const adminVariantSchema = z.object({
  id: z.string().regex(UUID_REGEX, "Invalid variant ID.").optional(),
  productId: z.string().regex(UUID_REGEX, "Invalid product ID."),
  sku: z
    .string()
    .trim()
    .min(2, "SKU is required.")
    .max(64)
    .regex(/^[A-Za-z0-9_-]+$/, "SKU may contain letters, numbers, hyphens, and underscores."),
  title: z.string().trim().min(1, "Variant title is required.").max(120),
  optionsJson: z
    .string()
    .trim()
    .default("{}")
    .transform((raw, ctx) => {
      try {
        const parsed = JSON.parse(raw || "{}");
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: "Options must be a JSON object.",
          });
          return z.NEVER;
        }
        const cleaned: Record<string, string> = {};
        for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
          if (typeof v !== "string" && typeof v !== "number" && typeof v !== "boolean") {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              message: "Option values must be strings, numbers, or booleans.",
            });
            return z.NEVER;
          }
          cleaned[k.trim()] = String(v).trim();
        }
        return cleaned;
      } catch {
        ctx.addIssue({ code: z.ZodIssueCode.custom, message: "Invalid JSON for options." });
        return z.NEVER;
      }
    }),
  priceMinor: z.coerce
    .number()
    .int("Price must be an integer in minor units.")
    .min(0)
    .max(100_000_000),
  currencyCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(CURRENCY_REGEX, "Enter a valid 3-letter ISO currency code."),
  isActive: z.boolean().default(true),
  requiresShipping: z.boolean().default(true),
  weightGrams: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
    z.number().int().min(0).max(500_000).nullable()
  ),
});

export const adminInventoryAdjustmentSchema = z.object({
  variantId: z.string().regex(UUID_REGEX, "Invalid variant ID."),
  movementType: z.enum(["restock", "adjustment"]),
  quantityDelta: z.coerce
    .number()
    .int("Quantity change must be a whole number.")
    .refine((n) => n !== 0 && Math.abs(n) <= 100_000, {
      message: "Quantity change must be non-zero and within ±100,000.",
    }),
  note: z.string().trim().min(3, "Reason/note is required (3–300 chars).").max(300),
});

export const adminOrderStatusTransitionSchema = z.object({
  orderId: z.string().regex(UUID_REGEX, "Invalid order ID."),
  action: z.enum(["confirm", "ship", "deliver", "cancel"]),
  reason: z.string().trim().max(500).optional(),
  restoreCoupon: z.boolean().default(false),
});

export const adminStoreSettingsSchema = z.object({
  whatsappNumber: z
    .string()
    .trim()
    .optional()
    .transform((v) => {
      if (!v) return null;
      const digits = v.replace(/\D/g, "");
      return digits.length > 0 ? digits : null;
    })
    .refine((v) => v === null || /^[1-9][0-9]{6,14}$/.test(v), {
      message: "WhatsApp number must be 7–15 international digits (e.g. 216XXXXXXXX).",
    }),
  whatsappEnabled: z.boolean().default(true),
});

export const adminInquiryCreateSchema = z.object({
  customerName: z.string().trim().min(2, "Customer name is required.").max(120),
  contactPhone: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null))
    .refine((v) => v === null || internationalPhoneRegex.test(v), {
      message: "Phone must be in international format (e.g. +216XXXXXXXX).",
    }),
  productNameSnapshot: z
    .string()
    .trim()
    .max(160)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  skuSnapshot: z
    .string()
    .trim()
    .max(64)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  requestedQuantity: z.coerce.number().int().min(1).max(999).default(1),
  messageText: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export const adminInquiryUpdateSchema = z.object({
  inquiryId: z.string().regex(UUID_REGEX, "Invalid inquiry ID."),
  status: z.enum(["new", "contacted", "negotiating", "converted", "closed"]),
  adminNotes: z
    .string()
    .trim()
    .max(2000)
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

const optionalIsoDate = z
  .string()
  .trim()
  .optional()
  .transform((v, ctx) => {
    if (!v || v.length === 0) return null;
    const ms = Date.parse(v);
    if (Number.isNaN(ms)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Invalid date value.",
      });
      return z.NEVER;
    }
    return new Date(ms).toISOString();
  });

export const adminCouponSchema = z
  .object({
    id: z.string().regex(UUID_REGEX, "Invalid coupon ID.").optional(),
    code: z
      .string()
      .trim()
      .toUpperCase()
      .min(3, "Coupon code must be at least 3 characters.")
      .max(40)
      .regex(/^[A-Z0-9_-]+$/, "Code must contain uppercase letters, numbers, - or _."),
    discountType: z.enum(["percentage", "fixed_amount"]),
    discountValue: z.coerce.number().int().min(1, "Discount value must be > 0.").max(100_000_000),
    currencyCode: z
      .string()
      .trim()
      .toUpperCase()
      .optional()
      .transform((v) => (v && v.length > 0 ? v : null)),
    minOrderMinor: z.coerce.number().int().min(0).max(100_000_000).default(0),
    maxUses: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
      z.number().int().min(1).max(1_000_000).nullable()
    ),
    startsAt: optionalIsoDate,
    endsAt: optionalIsoDate,
    isActive: z.boolean().default(true),
  })
  .superRefine((data, ctx) => {
    if (data.discountType === "percentage" && data.discountValue > 100) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["discountValue"],
        message: "Percentage discount cannot exceed 100.",
      });
    }
    if (
      data.discountType === "fixed_amount" &&
      (!data.currencyCode || !CURRENCY_REGEX.test(data.currencyCode))
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["currencyCode"],
        message: "Fixed-amount coupons require a 3-letter currency code.",
      });
    }
    if (data.startsAt && data.endsAt && new Date(data.endsAt) <= new Date(data.startsAt)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["endsAt"],
        message: "End date must be after start date.",
      });
    }
  });
