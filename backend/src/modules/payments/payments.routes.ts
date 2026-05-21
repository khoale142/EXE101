import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard";
import { portalGuard } from "../../middlewares/portalGuard";
import {
  cassoWebhookHandler,
  vietqrInitPaymentHandler,
  vietqrManualConfirmHandler,
  getPaymentStatusHandler,
} from "./payments.controller";

const router = Router();

router.post("/vietqr/init", authGuard, portalGuard(["CUSTOMER", "POS"]), vietqrInitPaymentHandler);
router.post("/vietqr/:orderId/manual-confirm", authGuard, portalGuard(["POS"]), vietqrManualConfirmHandler);
router.post("/casso/webhook", cassoWebhookHandler);
router.get("/:orderId/status", getPaymentStatusHandler);

export default router;
