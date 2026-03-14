import express, { Request, Response, NextFunction } from "express";
import { config } from "./config/index";
import productRouter from "./router/product.router";

const app = express();

// ── Middleware ───────────────────────────────────────────────────────────────
app.use(express.json());

// ── Routes ───────────────────────────────────────────────────────────────────
app.use("/products", productRouter);

// Health check
app.get("/health", (_req, res) => {
  res.json({ status: "ok" });
});

// ── Global Error Handler ─────────────────────────────────────────────────────
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "internal_server_error" });
});

// ── Start ────────────────────────────────────────────────────────────────────
app.listen(config.port, () => {
  console.log(`Server running on port ${config.port}`);
});

export default app;
