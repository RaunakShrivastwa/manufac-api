import { z } from "zod";

const skuRegex = /^[a-zA-Z0-9_/-]{3,32}$/;

export const createProductSchema = z.object({
  sku: z
    .string()
    .regex(skuRegex, "SKU must be 3-32 characters: letters, numbers, _, /, -"),
  name: z.string().min(1).max(120),
  baseCost: z
    .number()
    .nonnegative()
    .multipleOf(0.01, "baseCost can have at most 2 decimal places"),
  currency: z
    .string()
    .length(3)
    .regex(/^[A-Z]{3}$/, "currency must be 3 uppercase letters"),
  tags: z
    .array(z.string().min(1).max(20))
    .min(0)
    .max(10)
    .default([]),
});

export const updateProductSchema = createProductSchema
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  });

export const listQuerySchema = z.object({
  limit: z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : 20))
    .pipe(z.number().int().min(1).max(100)),
  offset: z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : 0))
    .pipe(z.number().int().min(0)),
  q: z.string().min(1).max(64).optional(),
});
