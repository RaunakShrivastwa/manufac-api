import { Router } from "express";
import {
  createProduct,
  getProduct,
  listProducts,
  updateProduct,
  deleteProduct,
} from "../controller/product.controller";

const router = Router();

router.post("/", createProduct);
router.get("/", listProducts);
router.get("/:id", getProduct);
router.patch("/:id", updateProduct);
router.delete("/:id", deleteProduct);

export default router;
