import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/apiError";
import { pool } from "../../config/db";
import { createVietqrPaymentSchema } from "./payments.schema";
import {
  initVietqrPayment,
  getPaymentStatus,
  manualConfirmVietqrPayment,
} from "./payments.service";
import { handleCassoWebhook } from "./payments.reconcile.service";

async function assertCanAccessPaymentOrder(
  req: Request,
  orderId: number,
  options: { allowCustomer?: boolean; allowPos?: boolean },
) {
  const u = req.user;
  if (!u?.sub) throw new ApiError(401, "Unauthorized");

  if (options.allowCustomer && u.portal === "CUSTOMER") {
    const r = await pool.query(
      `
        SELECT 1
        FROM coffee_chain_db.orders
        WHERE id = $1
          AND customer_id = $2
        LIMIT 1
      `,
      [orderId, Number(u.sub)],
    );

    if (r.rows[0]) return;
  }

  if (options.allowPos && u.portal === "POS") {
    if (!u.storeId) throw new ApiError(400, "POS missing storeId");

    const r = await pool.query(
      `
        SELECT 1
        FROM coffee_chain_db.orders
        WHERE id = $1
          AND store_id = $2
        LIMIT 1
      `,
      [orderId, Number(u.storeId)],
    );

    if (r.rows[0]) return;
  }

  throw new ApiError(403, "Forbidden payment order access");
}


export const vietqrInitPaymentHandler = asyncHandler(async (req: Request, res: Response) => {
  const body = createVietqrPaymentSchema.parse(req.body);
  await assertCanAccessPaymentOrder(req, body.orderId, {
    allowCustomer: true,
    allowPos: true,
  });
  const result = await initVietqrPayment(body.orderId);
  res.json(result);
});

export const vietqrManualConfirmHandler = asyncHandler(async (req: Request, res: Response) => {
  const orderId = Number(req.params.orderId);
  if (!Number.isInteger(orderId) || orderId < 1) {
    res.status(400).json({ message: "Invalid orderId" });
    return;
  }
  await assertCanAccessPaymentOrder(req, orderId, { allowPos: true });
  const result = await manualConfirmVietqrPayment(orderId);
  res.json(result);
});

export const cassoWebhookHandler = asyncHandler(async (req: Request, res: Response) => {
  const result = await handleCassoWebhook({
    secureToken: req.header("secure-token"),
    body: req.body,
  });
  res.json(result);
});

export const getPaymentStatusHandler = asyncHandler(async (req: Request, res: Response) => {
  const orderId = Number(req.params.orderId);
  if (!Number.isInteger(orderId) || orderId < 1) {
    res.status(400).json({ message: "Invalid orderId" });
    return;
  }
  const result = await getPaymentStatus(orderId);
  if (!result) {
    res.status(404).json({ message: "Order not found" });
    return;
  }
  res.json(result);
});
