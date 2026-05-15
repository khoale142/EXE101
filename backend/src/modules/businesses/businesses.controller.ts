import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/apiError";
import {
  getBusinessStoresForUser,
  getMyBusinessesForUser,
} from "./businesses.service";

export const getMyBusinesses = asyncHandler(
  async (req: Request, res: Response) => {
    const user = req.user!;
    const userId = Number(user.sub);

    const businesses = await getMyBusinessesForUser({
      userId,
      portal: user.portal,
      roles: user.roles || [],
      storeIds: user.storeIds || (user.storeId ? [user.storeId] : []),
    });

    res.json({ businesses });
  },
);

export const getBusinessStores = asyncHandler(
  async (req: Request, res: Response) => {
    const user = req.user!;
    const userId = Number(user.sub);
    const businessId = Number(req.params.businessId);

    if (!Number.isFinite(businessId) || businessId <= 0) {
      throw new ApiError(400, "Invalid business id");
    }

    const stores = await getBusinessStoresForUser({
      userId,
      businessId,
      portal: user.portal,
      roles: user.roles || [],
      storeIds: user.storeIds || (user.storeId ? [user.storeId] : []),
    });

    res.json({ stores });
  },
);
