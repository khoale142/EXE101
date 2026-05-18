import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/apiError";
import { pool } from "../../config/db";
import { previewEligibleComboRules } from "./comboRule.service";

async function resolveBusinessIdFromPosStore(req: Request) {
  const u = req.user;
  if (!u) throw new ApiError(401, "Unauthorized");
  if (u.portal !== "POS") throw new ApiError(403, "Forbidden (portal)");
  if (!u.storeId) throw new ApiError(400, "POS missing storeId");

  const r = await pool.query(
    `
      SELECT business_id
      FROM coffee_chain_db.stores
      WHERE id = $1
        AND COALESCE(is_active, TRUE) = TRUE
      LIMIT 1
    `,
    [Number(u.storeId)],
  );

  const row = r.rows[0];
  if (!row?.business_id) {
    throw new ApiError(400, "Store khong ton tai hoac chua gan business");
  }

  return Number(row.business_id);
}

export const previewCombos = asyncHandler(async (req: Request, res: Response) => {
  const items = Array.isArray(req.body?.items) ? req.body.items : [];
  const businessId = await resolveBusinessIdFromPosStore(req);

  const data = await previewEligibleComboRules({
    businessId,
    items: items.map((x: any) => ({
      productVariantId: Number(x.productVariantId),
      quantity: Number(x.quantity),
    })),
  });

  res.json(data);
});
