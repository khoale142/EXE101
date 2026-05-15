import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard";
import { portalGuard } from "../../middlewares/portalGuard";
import { getBusinessStores, getMyBusinesses } from "./businesses.controller";
import { requireBusinessScopeFromParam } from "../../middlewares/scopeGuard";

const router = Router();

router.get(
  "/my",
  authGuard,
  portalGuard(["OFFICE", "STORE", "POS"]),
  getMyBusinesses
);

router.get(
  "/:businessId/stores",
  authGuard,
  portalGuard(["OFFICE", "STORE", "POS"]),
  requireBusinessScopeFromParam("businessId"),
  getBusinessStores
);

export default router;