import { Request, Response } from "express";
import { Prisma } from "@prisma/client";
import prisma from "../config/db";
import { computeFinalPrice } from "../config/pricing";
import {
  createProductSchema,
  updateProductSchema,
  listQuerySchema,
} from "../config/validation";


export async function createProduct(req: Request, res: Response): Promise<void> {
  const parsed = createProductSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const data = parsed.data;

  let final_price: number;
  try {
    final_price = await computeFinalPrice(Number(data.baseCost));
  } catch {
    res.status(502).json({ error: "pricing_unavailable" });
    return;
  }

  try {
    const product = await prisma.product.create({
      data: {
        sku: data.sku,
        name: data.name,
        baseCost: data.baseCost,
        currency: data.currency,
        tags: data.tags,
      },
    });
    res.status(201).json({ ...product, final_price });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      res.status(409).json({ error: "SKU already exists" });
      return;
    }
    throw err;
  }
}

// ── GET /products/:id ───────────────────────────────────────────────────────
export async function getProduct(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  const product = await prisma.product.findUnique({ where: { id } });
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  let final_price: number;
  try {
    final_price = await computeFinalPrice(Number(product.baseCost));
  } catch {
    res.status(502).json({ error: "pricing_unavailable" });
    return;
  }

  res.json({ ...product, final_price });
}

// ── GET /products ───────────────────────────────────────────────────────────
export async function listProducts(req: Request, res: Response): Promise<void> {
  const parsed = listQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const { limit, offset, q } = parsed.data;

  const where: Prisma.ProductWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { sku: { contains: q, mode: "insensitive" } },
        ],
      }
    : {};

  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({ where, skip: offset, take: limit, orderBy: { createdAt: "desc" } }),
  ]);

  // final_price is NOT returned on list responses (per spec)
  res.json({ total, limit, offset, data: products });
}

// ── PATCH /products/:id ─────────────────────────────────────────────────────
export async function updateProduct(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  const parsed = updateProductSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const exists = await prisma.product.findUnique({ where: { id } });
  if (!exists) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  let final_price: number;
  try {
    const baseCostForPricing =
      parsed.data.baseCost !== undefined
        ? parsed.data.baseCost
        : Number(exists.baseCost);
    final_price = await computeFinalPrice(baseCostForPricing);
  } catch {
    res.status(502).json({ error: "pricing_unavailable" });
    return;
  }

  try {
    const product = await prisma.product.update({
      where: { id },
      data: parsed.data,
    });
    res.json({ ...product, final_price });
  } catch (err) {
    if (
      err instanceof Prisma.PrismaClientKnownRequestError &&
      err.code === "P2002"
    ) {
      res.status(409).json({ error: "SKU already exists" });
      return;
    }
    throw err;
  }
}

// ── DELETE /products/:id ────────────────────────────────────────────────────
export async function deleteProduct(req: Request, res: Response): Promise<void> {
  const { id } = req.params;

  const exists = await prisma.product.findUnique({ where: { id } });
  if (!exists) {
    res.status(404).json({ error: "Product not found" });
    return;
  }

  await prisma.product.delete({ where: { id } });
  res.status(204).send();
}
