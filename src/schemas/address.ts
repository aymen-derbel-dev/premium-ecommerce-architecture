import { z } from "zod";
import { internationalPhoneRegex } from "@/features/auth/schemas";

export const addressSchema = z.object({
  addressType: z.enum(["shipping", "billing", "both"]).default("shipping"),
  recipientName: z.string().trim().min(2, "Recipient name is required.").max(120),
  governorate: z.string().trim().min(2, "Governorate is required.").max(80),
  delegation: z
    .string()
    .trim()
    .max(80)
    .nullish()
    .transform((v) => (v && v.length > 0 ? v : null)),
  locality: z.string().trim().min(2, "Locality / city is required.").max(80),
  line1: z.string().trim().min(3, "Street address is required.").max(200),
  line2: z
    .string()
    .trim()
    .max(200)
    .nullish()
    .transform((v) => (v && v.length > 0 ? v : null)),
  postalCode: z
    .string()
    .trim()
    .max(20)
    .nullish()
    .transform((v) => (v && v.length > 0 ? v : null)),
  countryCode: z
    .string()
    .trim()
    .length(2)
    .default("TN")
    .transform((v) => v.toUpperCase()),
  phone: z
    .string()
    .trim()
    .regex(internationalPhoneRegex, "Phone must be in international format (e.g. +216XXXXXXXX)."),
  isDefaultShipping: z.boolean().default(false),
  isDefaultBilling: z.boolean().default(false),
});

export type AddressInput = z.infer<typeof addressSchema>;
