import { Router } from "express";
import { authGuard } from "../../middlewares/authGuard";
import { portalGuard } from "../../middlewares/portalGuard";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/apiError";
import { getPosMenu } from "./menu.service";

const router = Router();

router.use(authGuard, portalGuard(["POS"]));

function getStoreIdFromReq(req: any): number {
  const storeId = Number(req.user?.storeId);
  if (!Number.isFinite(storeId) || storeId <= 0) {
    throw new ApiError(400, "POS missing storeId");
  }
  return storeId;
}

router.get(
  "/",
  asyncHandler(async (req, res) => {
    const data = await getPosMenu({ storeId: getStoreIdFromReq(req) });
    res.json(data);
  }),
);

export default router;