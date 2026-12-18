import { z } from "zod";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const checkoutItemSchema = z.object({
  variantId: z.string().regex(UUID_REGEX, "Invalid variant identifier."),
  quantity: z.number().int().min(1).max(99),
});

export const checkoutQuoteRequestSchema = z.object({
  items: z.array(checkoutItemSchema).min(1, "Cart cannot be empty.").max(50),
  shippingMethodId: z.string().regex(UUID_REGEX).nullish(),
  couponCode: z
    .string()
    .trim()
    .max(64)
    .nullish()
    .transform((v) => (v && v.length > 0 ? v.toUpperCase() : null)),
});

export const placeOrderSchema = checkoutQuoteRequestSchema.extend({
  shippingAddressId: z.string().regex(UUID_REGEX, "Please select a valid shipping address."),
  idempotencyKey: z.string().trim().min(8).max(128),
});
