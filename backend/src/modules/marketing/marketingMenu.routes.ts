import { Router } from "express";
import {
  getMarketingMenuCategories,
  getMarketingMenuIngredients,
  getMarketingMenuProductById,
  getMarketingMenuProducts,
  getMarketingMenuVariantRecipe,
  patchMarketingMenuProduct,
  patchMarketingMenuProductToggleActive,
  patchMarketingMenuProductToggleSoldOut,
  patchMarketingMenuVariant,
  patchMarketingMenuVariantToggleActive,
  postMarketingMenuCategory,
  postMarketingMenuIngredient,
  postMarketingMenuProduct,
  postMarketingMenuVariant,
  putMarketingMenuVariantRecipe,
} from "./marketingMenu.controller";

const router = Router();

router.get("/categories", getMarketingMenuCategories);
router.post("/categories", postMarketingMenuCategory);

router.get("/ingredients", getMarketingMenuIngredients);
router.post("/ingredients", postMarketingMenuIngredient);

router.get("/products", getMarketingMenuProducts);
router.post("/products", postMarketingMenuProduct);
router.get("/products/:id", getMarketingMenuProductById);
router.patch("/products/:id", patchMarketingMenuProduct);
router.patch("/products/:id/toggle-active", patchMarketingMenuProductToggleActive);
router.patch("/products/:id/toggle-sold-out", patchMarketingMenuProductToggleSoldOut);
router.post("/products/:id/variants", postMarketingMenuVariant);

router.get("/variants/:id/recipe", getMarketingMenuVariantRecipe);
router.put("/variants/:id/recipe", putMarketingMenuVariantRecipe);

router.patch("/variants/:id", patchMarketingMenuVariant);
router.patch("/variants/:id/toggle-active", patchMarketingMenuVariantToggleActive);

export default router;