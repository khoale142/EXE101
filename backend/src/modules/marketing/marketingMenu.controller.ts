import { Request, Response } from "express";
import { asyncHandler } from "../../utils/asyncHandler";
import { ApiError } from "../../utils/apiError";
import {
  createMarketingMenuCategory,
  createMarketingMenuIngredient,
  createMarketingMenuProduct,
  createMarketingMenuVariant,
  getMarketingMenuProductDetail,
  listMarketingMenuCategories,
  listMarketingMenuIngredients,
  listMarketingMenuProducts,
  listMarketingMenuVariantRecipe,
  replaceMarketingMenuVariantRecipe,
  resolveMarketingMenuBusinessId,
  toggleMarketingMenuProductActive,
  toggleMarketingMenuProductSoldOut,
  toggleMarketingMenuVariantActive,
  updateMarketingMenuProduct,
  updateMarketingMenuVariant,
} from "./marketingMenu.service";

function parseOptionalBoolean(value: unknown): boolean | undefined {
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  return undefined;
}

function parseOptionalNumber(value: unknown): number | undefined {
  if (value == null || String(value).trim() === "") return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
}

function readRequestedBusinessId(req: Request): number | null {
  const raw =
    req.headers["x-business-id"] ??
    req.query.businessId ??
    req.body?.businessId ??
    req.body?.business_id;

  const value = Array.isArray(raw) ? raw[0] : raw;
  if (value == null || String(value).trim() === "") return null;

  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) {
    throw new ApiError(400, "businessId không hợp lệ");
  }

  return n;
}

async function getBusinessIdFromReq(req: Request): Promise<number> {
  const user = req.user;
  if (!user?.sub) throw new ApiError(401, "Unauthorized");

  return resolveMarketingMenuBusinessId({
    userId: Number(user.sub),
    portal: user.portal,
    roles: user.roles || [],
    storeIds: user.storeIds || (user.storeId ? [user.storeId] : []),
    requestedBusinessId: readRequestedBusinessId(req),
  });
}

export const getMarketingMenuCategories = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);
    const data = await listMarketingMenuCategories(businessId);
    res.json({ data });
  },
);

export const postMarketingMenuCategory = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);
    const data = await createMarketingMenuCategory(businessId, {
      name: req.body.name,
      description: req.body.description,
    });
    res.status(201).json({ data });
  },
);

export const getMarketingMenuProducts = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);

    const data = await listMarketingMenuProducts({
      businessId,
      keyword: req.query.keyword ? String(req.query.keyword) : undefined,
      categoryId: parseOptionalNumber(req.query.categoryId),
      isActive: parseOptionalBoolean(req.query.isActive),
      isSoldOut: parseOptionalBoolean(req.query.isSoldOut),
      limit: parseOptionalNumber(req.query.limit),
      offset: parseOptionalNumber(req.query.offset),
    });

    res.json({ data });
  },
);

export const postMarketingMenuProduct = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);

    const data = await createMarketingMenuProduct(businessId, {
      categoryId:
        req.body.categoryId === null || req.body.category_id === null
          ? null
          : req.body.categoryId != null
            ? Number(req.body.categoryId)
            : req.body.category_id != null
              ? Number(req.body.category_id)
              : undefined,
      name: req.body.name,
      imageUrl: req.body.imageUrl ?? req.body.image_url,
      isActive:
        typeof req.body.isActive === "boolean"
          ? req.body.isActive
          : typeof req.body.is_active === "boolean"
            ? req.body.is_active
            : undefined,
      isSoldOut:
        typeof req.body.isSoldOut === "boolean"
          ? req.body.isSoldOut
          : typeof req.body.is_sold_out === "boolean"
            ? req.body.is_sold_out
            : undefined,
      isNew:
        typeof req.body.isNew === "boolean"
          ? req.body.isNew
          : typeof req.body.is_new === "boolean"
            ? req.body.is_new
            : undefined,
      isBestSeller:
        typeof req.body.isBestSeller === "boolean"
          ? req.body.isBestSeller
          : typeof req.body.is_best_seller === "boolean"
            ? req.body.is_best_seller
            : undefined,
      variants: req.body.variants,
    });

    res.status(201).json({ data });
  },
);

export const getMarketingMenuProductById = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);
    const id = Number(req.params.id);
    const data = await getMarketingMenuProductDetail(businessId, id);
    res.json({ data });
  },
);

export const patchMarketingMenuProduct = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);
    const id = Number(req.params.id);

    const data = await updateMarketingMenuProduct(businessId, id, {
      categoryId:
        req.body.categoryId === null || req.body.category_id === null
          ? null
          : req.body.categoryId != null
            ? Number(req.body.categoryId)
            : req.body.category_id != null
              ? Number(req.body.category_id)
              : undefined,
      name: req.body.name,
      imageUrl: req.body.imageUrl ?? req.body.image_url,
      isActive:
        typeof req.body.isActive === "boolean"
          ? req.body.isActive
          : typeof req.body.is_active === "boolean"
            ? req.body.is_active
            : undefined,
      isSoldOut:
        typeof req.body.isSoldOut === "boolean"
          ? req.body.isSoldOut
          : typeof req.body.is_sold_out === "boolean"
            ? req.body.is_sold_out
            : undefined,
      isNew:
        typeof req.body.isNew === "boolean"
          ? req.body.isNew
          : typeof req.body.is_new === "boolean"
            ? req.body.is_new
            : undefined,
      isBestSeller:
        typeof req.body.isBestSeller === "boolean"
          ? req.body.isBestSeller
          : typeof req.body.is_best_seller === "boolean"
            ? req.body.is_best_seller
            : undefined,
    });

    res.json({ data });
  },
);

export const patchMarketingMenuProductToggleActive = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);
    const id = Number(req.params.id);

    const isActive =
      req.body.isActive === true ||
      req.body.isActive === "true" ||
      req.body.is_active === true ||
      req.body.is_active === "true";

    const data = await toggleMarketingMenuProductActive(
      businessId,
      id,
      isActive,
    );
    res.json({ data });
  },
);

export const patchMarketingMenuProductToggleSoldOut = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);
    const id = Number(req.params.id);

    const isSoldOut =
      req.body.isSoldOut === true ||
      req.body.isSoldOut === "true" ||
      req.body.is_sold_out === true ||
      req.body.is_sold_out === "true";

    const data = await toggleMarketingMenuProductSoldOut(
      businessId,
      id,
      isSoldOut,
    );
    res.json({ data });
  },
);

export const postMarketingMenuVariant = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);
    const productId = Number(req.params.id);

    const price = Number(req.body.price);
    if (!Number.isFinite(price) || price < 0) {
      throw new ApiError(400, "Giá variant không hợp lệ");
    }

    const costPriceRaw = req.body.costPrice ?? req.body.cost_price;
    const costPrice =
      costPriceRaw != null && String(costPriceRaw).trim() !== ""
        ? Number(costPriceRaw)
        : undefined;

    if (
      costPrice !== undefined &&
      (!Number.isFinite(costPrice) || costPrice < 0)
    ) {
      throw new ApiError(400, "Giá vốn variant không hợp lệ");
    }

    const data = await createMarketingMenuVariant(businessId, productId, {
      sku: req.body.sku,
      size: req.body.size,
      price,
      costPrice,
      isActive:
        typeof req.body.isActive === "boolean"
          ? req.body.isActive
          : typeof req.body.is_active === "boolean"
            ? req.body.is_active
            : undefined,
    });

    res.status(201).json({ data });
  },
);

export const patchMarketingMenuVariant = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);
    const id = Number(req.params.id);

    const data = await updateMarketingMenuVariant(businessId, id, {
      sku: req.body.sku,
      size: req.body.size,
      price: req.body.price != null ? Number(req.body.price) : undefined,
      costPrice:
        req.body.costPrice != null
          ? Number(req.body.costPrice)
          : req.body.cost_price != null
            ? Number(req.body.cost_price)
            : undefined,
      isActive:
        typeof req.body.isActive === "boolean"
          ? req.body.isActive
          : typeof req.body.is_active === "boolean"
            ? req.body.is_active
            : undefined,
    });

    res.json({ data });
  },
);

export const patchMarketingMenuVariantToggleActive = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);
    const id = Number(req.params.id);

    const isActive =
      req.body.isActive === true ||
      req.body.isActive === "true" ||
      req.body.is_active === true ||
      req.body.is_active === "true";

    const data = await toggleMarketingMenuVariantActive(
      businessId,
      id,
      isActive,
    );
    res.json({ data });
  },
);

export const getMarketingMenuIngredients = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);

    const data = await listMarketingMenuIngredients({
      businessId,
      keyword: req.query.keyword ? String(req.query.keyword) : undefined,
      isStockCounted: parseOptionalBoolean(req.query.isStockCounted),
      includeVirtual: parseOptionalBoolean(req.query.includeVirtual),
      limit: parseOptionalNumber(req.query.limit),
      offset: parseOptionalNumber(req.query.offset),
    });

    res.json({ data });
  },
);

export const postMarketingMenuIngredient = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);

    const data = await createMarketingMenuIngredient(businessId, {
      mode: req.body.mode,
      code: req.body.code,
      name: req.body.name,
      category: req.body.category,
      storageUnit: req.body.storageUnit ?? req.body.storage_unit,
      usageUnit: req.body.usageUnit ?? req.body.usage_unit,
      conversionRatio:
        req.body.conversionRatio != null
          ? Number(req.body.conversionRatio)
          : req.body.conversion_ratio != null
            ? Number(req.body.conversion_ratio)
            : undefined,
      costPerStorageUnit:
        req.body.costPerStorageUnit != null
          ? Number(req.body.costPerStorageUnit)
          : req.body.cost_per_storage_unit != null
            ? Number(req.body.cost_per_storage_unit)
            : undefined,
      countSheetType: req.body.countSheetType ?? req.body.count_sheet_type,
      toleranceBuffer:
        req.body.toleranceBuffer != null
          ? Number(req.body.toleranceBuffer)
          : req.body.tolerance_buffer != null
            ? Number(req.body.tolerance_buffer)
            : undefined,
      parentIngredientId:
        req.body.parentIngredientId != null
          ? Number(req.body.parentIngredientId)
          : req.body.parent_id != null
            ? Number(req.body.parent_id)
            : undefined,
      parentInputQty:
        req.body.parentInputQty != null
          ? Number(req.body.parentInputQty)
          : req.body.parent_input_qty != null
            ? Number(req.body.parent_input_qty)
            : undefined,
      virtualOutputQty:
        req.body.virtualOutputQty != null
          ? Number(req.body.virtualOutputQty)
          : req.body.virtual_output_qty != null
            ? Number(req.body.virtual_output_qty)
            : undefined,
    });

    res.status(201).json({ data });
  },
);

export const getMarketingMenuVariantRecipe = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);
    const variantId = Number(req.params.id);

    const data = await listMarketingMenuVariantRecipe(businessId, variantId);
    res.json({ data });
  },
);

export const putMarketingMenuVariantRecipe = asyncHandler(
  async (req: Request, res: Response) => {
    const businessId = await getBusinessIdFromReq(req);
    const variantId = Number(req.params.id);

    const lines = Array.isArray(req.body.lines)
      ? req.body.lines.map((line: any) => ({
          ingredientId:
            line.ingredientId != null
              ? Number(line.ingredientId)
              : Number(line.ingredient_id),
          quantity: Number(line.quantity),
          unitInRecipe: line.unitInRecipe ?? line.unit_in_recipe,
        }))
      : [];

    const data = await replaceMarketingMenuVariantRecipe(
      businessId,
      variantId,
      {
        lines,
      },
    );

    res.json({ data });
  },
);
