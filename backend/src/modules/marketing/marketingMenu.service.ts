import { pool } from "../../config/db";
import { ApiError } from "../../utils/apiError";
import type { Portal } from "../../utils/jwt";
import { getMyBusinessesForUser } from "../businesses/businesses.service";

type NullableText = string | null;

export type MarketingMenuListItem = {
  id: number;
  businessId: number;
  categoryId: number | null;
  categoryName: string | null;
  name: string;
  imageUrl: string | null;
  isActive: boolean;
  isSoldOut: boolean;
  isNew: boolean;
  isBestSeller: boolean;
  variantCount: number;
  activeVariantCount: number;
  createdAt: string | null;
};

export type MarketingMenuVariant = {
  id: number;
  businessId: number;
  productId: number;
  sku: string | null;
  size: string;
  price: number;
  costPrice: number;
  isActive: boolean;
  recipeLineCount?: number;
  createdAt: string | null;
};

export type MarketingMenuProductDetail = {
  id: number;
  businessId: number;
  categoryId: number | null;
  categoryName: string | null;
  name: string;
  imageUrl: string | null;
  isActive: boolean;
  isSoldOut: boolean;
  isNew: boolean;
  isBestSeller: boolean;
  createdAt: string | null;
  variants: MarketingMenuVariant[];
};

export type MarketingMenuIngredient = {
  id: number;
  businessId: number;
  code: string;
  name: string;
  category: string | null;
  storageUnit: string | null;
  usageUnit: string | null;
  conversionRatio: number;
  parentId: number | null;
  parentCode: string | null;
  parentName: string | null;
  processingRatio: number;
  costPerStorageUnit: number | null;
  isStockCounted: boolean;
  toleranceBuffer: number;
  countSheetType: string;
  createdAt: string | null;
};

export type MarketingMenuRecipeLine = {
  id: number;
  businessId: number;
  productVariantId: number;
  ingredientId: number;
  ingredientCode: string;
  ingredientName: string;
  ingredientCategory: string | null;
  quantity: number;
  unitInRecipe: string | null;
  ingredientUsageUnit: string | null;
  parentId: number | null;
  parentCode: string | null;
  parentName: string | null;
  processingRatio: number;
  finalDeductIngredientId: number;
  finalDeductIngredientCode: string;
  finalDeductIngredientName: string;
  finalDeductQuantityPerItem: number;
};

const VALID_COUNT_SHEET_TYPES = new Set([
  "bakery",
  "ingredient_liquid",
  "ingredient_dry",
  "consumable",
  "merchandise",
]);

function normalizeNullableText(value: unknown): NullableText {
  const text = String(value ?? "").trim();
  return text ? text : null;
}

function normalizeRequiredText(value: unknown, fieldName: string): string {
  const text = String(value ?? "").trim();
  if (!text) throw new ApiError(400, `${fieldName} không được để trống`);
  return text;
}

function normalizeIngredientCode(value: unknown): string {
  return normalizeRequiredText(value, "Mã nguyên liệu")
    .toUpperCase()
    .replace(/\s+/g, "_");
}

function round4(value: number) {
  return Math.round(Number(value || 0) * 10000) / 10000;
}

function parsePositiveNumber(value: unknown, fieldName: string): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) {
    throw new ApiError(400, `${fieldName} phải lớn hơn 0`);
  }
  return n;
}

function parseNonNegativeNumber(value: unknown, fieldName: string): number {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) {
    throw new ApiError(400, `${fieldName} không hợp lệ`);
  }
  return n;
}

function normalizeCountSheetType(value: unknown): string {
  const text = normalizeRequiredText(value, "Loại kiểm kê");
  if (!VALID_COUNT_SHEET_TYPES.has(text)) {
    throw new ApiError(
      400,
      "Loại kiểm kê không hợp lệ. Chỉ nhận bakery, ingredient_liquid, ingredient_dry, consumable, merchandise",
    );
  }
  return text;
}

function mapIngredient(row: any): MarketingMenuIngredient {
  return {
    id: Number(row.id),
    businessId: Number(row.business_id),
    code: String(row.code || ""),
    name: String(row.name || ""),
    category: row.category ? String(row.category) : null,
    storageUnit: row.storage_unit ? String(row.storage_unit) : null,
    usageUnit: row.usage_unit ? String(row.usage_unit) : null,
    conversionRatio: Number(row.conversion_ratio ?? 1),
    parentId: row.parent_id != null ? Number(row.parent_id) : null,
    parentCode: row.parent_code ? String(row.parent_code) : null,
    parentName: row.parent_name ? String(row.parent_name) : null,
    processingRatio: Number(row.processing_ratio ?? 1),
    costPerStorageUnit:
      row.cost_per_storage_unit != null
        ? Number(row.cost_per_storage_unit)
        : null,
    isStockCounted: Boolean(row.is_stock_counted),
    toleranceBuffer: Number(row.tolerance_buffer ?? 0),
    countSheetType: String(row.count_sheet_type || ""),
    createdAt: row.created_at ?? null,
  };
}

function mapRecipeLine(row: any): MarketingMenuRecipeLine {
  const recipeQty = Number(row.quantity || 0);
  const ratio = Number(row.processing_ratio || 1);
  const finalDeductQuantityPerItem =
    row.parent_id != null ? round4(recipeQty * ratio) : recipeQty;

  return {
    id: Number(row.id),
    businessId: Number(row.business_id),
    productVariantId: Number(row.product_variant_id),
    ingredientId: Number(row.ingredient_id),
    ingredientCode: String(row.ingredient_code || ""),
    ingredientName: String(row.ingredient_name || ""),
    ingredientCategory: row.ingredient_category
      ? String(row.ingredient_category)
      : null,
    quantity: recipeQty,
    unitInRecipe: row.unit_in_recipe ? String(row.unit_in_recipe) : null,
    ingredientUsageUnit: row.ingredient_usage_unit
      ? String(row.ingredient_usage_unit)
      : null,
    parentId: row.parent_id != null ? Number(row.parent_id) : null,
    parentCode: row.parent_code ? String(row.parent_code) : null,
    parentName: row.parent_name ? String(row.parent_name) : null,
    processingRatio: ratio,
    finalDeductIngredientId:
      row.parent_id != null ? Number(row.parent_id) : Number(row.ingredient_id),
    finalDeductIngredientCode:
      row.parent_code ? String(row.parent_code) : String(row.ingredient_code || ""),
    finalDeductIngredientName:
      row.parent_name ? String(row.parent_name) : String(row.ingredient_name || ""),
    finalDeductQuantityPerItem,
  };
}

export async function resolveMarketingMenuBusinessId(params: {
  userId: number;
  portal: Portal;
  roles: string[];
  storeIds?: number[];
  requestedBusinessId?: number | null;
}) {
  const userId = Number(params.userId);
  if (!Number.isFinite(userId) || userId <= 0) {
    throw new ApiError(401, "Unauthorized");
  }

  const businesses = await getMyBusinessesForUser({
    userId,
    portal: params.portal,
    roles: params.roles || [],
    storeIds: params.storeIds || [],
  });

  if (!businesses.length) {
    throw new ApiError(403, "Bạn chưa được gán business nào");
  }

  const requestedBusinessId =
    params.requestedBusinessId != null ? Number(params.requestedBusinessId) : null;

  if (requestedBusinessId) {
    const matched = businesses.find((b) => Number(b.id) === requestedBusinessId);
    if (!matched) {
      throw new ApiError(403, "Bạn không có quyền truy cập business này");
    }
    return requestedBusinessId;
  }

  if (businesses.length === 1) {
    return Number(businesses[0].id);
  }

  throw new ApiError(
    400,
    "Tài khoản có nhiều business. Vui lòng chọn business hoặc gửi header x-business-id.",
  );
}

export async function listMarketingMenuCategories(businessId: number) {
  const r = await pool.query(
    `
      SELECT
        c.id,
        c.business_id,
        c.name,
        c.description
      FROM coffee_chain_db.categories c
      WHERE c.business_id = $1
      ORDER BY c.name ASC, c.id ASC
    `,
    [businessId],
  );

  return r.rows.map((row) => ({
    id: Number(row.id),
    businessId: Number(row.business_id),
    name: String(row.name || ""),
    description: row.description ? String(row.description) : null,
  }));
}

export async function createMarketingMenuCategory(
  businessId: number,
  body: {
    name: string;
    description?: string | null;
  },
) {
  const name = normalizeRequiredText(body.name, "Tên category");
  const description = normalizeNullableText(body.description);

  try {
    const r = await pool.query(
      `
        INSERT INTO coffee_chain_db.categories(
          business_id,
          name,
          description
        )
        VALUES ($1, $2, $3)
        RETURNING id, business_id, name, description
      `,
      [businessId, name, description],
    );

    const row = r.rows[0];
    return {
      id: Number(row.id),
      businessId: Number(row.business_id),
      name: String(row.name || ""),
      description: row.description ? String(row.description) : null,
    };
  } catch (err: any) {
    if (err?.code === "23505") {
      throw new ApiError(409, "Category này đã tồn tại trong business");
    }
    throw err;
  }
}

export async function listMarketingMenuProducts(params: {
  businessId: number;
  keyword?: string;
  categoryId?: number;
  isActive?: boolean;
  isSoldOut?: boolean;
  limit?: number;
  offset?: number;
}) {
  const values: any[] = [params.businessId];
  const whereParts: string[] = [`p.business_id = $1`];

  if (params.keyword) {
    values.push(params.keyword.trim());
    whereParts.push(`p.name ILIKE '%' || $${values.length} || '%'`);
  }

  if (params.categoryId != null && Number.isInteger(Number(params.categoryId))) {
    values.push(Number(params.categoryId));
    whereParts.push(`p.category_id = $${values.length}`);
  }

  if (typeof params.isActive === "boolean") {
    values.push(params.isActive);
    whereParts.push(`p.is_active = $${values.length}`);
  }

  if (typeof params.isSoldOut === "boolean") {
    values.push(params.isSoldOut);
    whereParts.push(`p.is_sold_out = $${values.length}`);
  }

  values.push(params.limit ?? 100);
  const limitParam = values.length;

  values.push(params.offset ?? 0);
  const offsetParam = values.length;

  const sql = `
    SELECT
      p.id,
      p.business_id,
      p.category_id,
      c.name AS category_name,
      p.name,
      p.image_url,
      p.is_active,
      p.is_sold_out,
      p.is_new,
      p.is_best_seller,
      p.created_at,
      COUNT(pv.id)::int AS variant_count,
      COUNT(*) FILTER (WHERE pv.is_active = TRUE)::int AS active_variant_count
    FROM coffee_chain_db.products p
    LEFT JOIN coffee_chain_db.categories c
      ON c.id = p.category_id
     AND c.business_id = p.business_id
    LEFT JOIN coffee_chain_db.product_variants pv
      ON pv.product_id = p.id
     AND pv.business_id = p.business_id
    WHERE ${whereParts.join(" AND ")}
    GROUP BY p.id, c.name
    ORDER BY c.name NULLS LAST, p.name ASC, p.id ASC
    LIMIT $${limitParam}
    OFFSET $${offsetParam}
  `;

  const r = await pool.query(sql, values);

  const countValues = values.slice(0, values.length - 2);
  const countSql = `
    SELECT COUNT(*)::int AS total
    FROM coffee_chain_db.products p
    WHERE ${whereParts.join(" AND ")}
  `;
  const countR = await pool.query(countSql, countValues);

  return {
    items: r.rows.map<MarketingMenuListItem>((row) => ({
      id: Number(row.id),
      businessId: Number(row.business_id),
      categoryId: row.category_id != null ? Number(row.category_id) : null,
      categoryName: row.category_name ? String(row.category_name) : null,
      name: String(row.name || ""),
      imageUrl: row.image_url ? String(row.image_url) : null,
      isActive: Boolean(row.is_active),
      isSoldOut: Boolean(row.is_sold_out),
      isNew: Boolean(row.is_new),
      isBestSeller: Boolean(row.is_best_seller),
      variantCount: Number(row.variant_count || 0),
      activeVariantCount: Number(row.active_variant_count || 0),
      createdAt: row.created_at ?? null,
    })),
    pagination: {
      limit: params.limit ?? 100,
      offset: params.offset ?? 0,
      total: Number(countR.rows[0]?.total || 0),
    },
  };
}

export async function getMarketingMenuProductDetail(
  businessId: number,
  productId: number,
): Promise<MarketingMenuProductDetail> {
  const productR = await pool.query(
    `
      SELECT
        p.id,
        p.business_id,
        p.category_id,
        c.name AS category_name,
        p.name,
        p.image_url,
        p.is_active,
        p.is_sold_out,
        p.is_new,
        p.is_best_seller,
        p.created_at
      FROM coffee_chain_db.products p
      LEFT JOIN coffee_chain_db.categories c
        ON c.id = p.category_id
       AND c.business_id = p.business_id
      WHERE p.id = $1
        AND p.business_id = $2
      LIMIT 1
    `,
    [productId, businessId],
  );

  const product = productR.rows[0];
  if (!product) throw new ApiError(404, "Món không tồn tại trong business này");

  const variantR = await pool.query(
    `
      SELECT
        pv.id,
        pv.business_id,
        pv.product_id,
        pv.sku,
        pv.size,
        pv.price,
        pv.cost_price,
        pv.is_active,
        pv.created_at,
        COUNT(pr.id)::int AS recipe_line_count
      FROM coffee_chain_db.product_variants pv
      LEFT JOIN coffee_chain_db.product_recipes pr
        ON pr.product_variant_id = pv.id
       AND pr.business_id = pv.business_id
      WHERE pv.product_id = $1
        AND pv.business_id = $2
      GROUP BY pv.id
      ORDER BY pv.size ASC, pv.id ASC
    `,
    [productId, businessId],
  );

  return {
    id: Number(product.id),
    businessId: Number(product.business_id),
    categoryId: product.category_id != null ? Number(product.category_id) : null,
    categoryName: product.category_name ? String(product.category_name) : null,
    name: String(product.name || ""),
    imageUrl: product.image_url ? String(product.image_url) : null,
    isActive: Boolean(product.is_active),
    isSoldOut: Boolean(product.is_sold_out),
    isNew: Boolean(product.is_new),
    isBestSeller: Boolean(product.is_best_seller),
    createdAt: product.created_at ?? null,
    variants: variantR.rows.map<MarketingMenuVariant>((row) => ({
      id: Number(row.id),
      businessId: Number(row.business_id),
      productId: Number(row.product_id),
      sku: row.sku ? String(row.sku) : null,
      size: String(row.size || ""),
      price: Number(row.price || 0),
      costPrice: Number(row.cost_price || 0),
      isActive: Boolean(row.is_active),
      recipeLineCount: Number(row.recipe_line_count || 0),
      createdAt: row.created_at ?? null,
    })),
  };
}

export async function createMarketingMenuProduct(
  businessId: number,
  body: {
    categoryId?: number | null;
    name: string;
    imageUrl?: string | null;
    isActive?: boolean;
    isSoldOut?: boolean;
    isNew?: boolean;
    isBestSeller?: boolean;
    variants?: Array<{
      sku?: string | null;
      size: string;
      price: number;
      costPrice?: number;
      isActive?: boolean;
    }>;
  },
) {
  const name = normalizeRequiredText(body.name, "Tên món");
  const imageUrl = normalizeNullableText(body.imageUrl);

  const categoryId = body.categoryId != null ? Number(body.categoryId) : null;
  if (categoryId) {
    const cR = await pool.query(
      `
        SELECT 1
        FROM coffee_chain_db.categories
        WHERE id = $1
          AND business_id = $2
        LIMIT 1
      `,
      [categoryId, businessId],
    );
    if (!cR.rows[0]) throw new ApiError(400, "Category không thuộc business này");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const productR = await client.query(
      `
        INSERT INTO coffee_chain_db.products(
          business_id,
          category_id,
          name,
          image_url,
          is_active,
          is_sold_out,
          is_new,
          is_best_seller
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
        RETURNING id
      `,
      [
        businessId,
        categoryId,
        name,
        imageUrl,
        body.isActive ?? true,
        body.isSoldOut ?? false,
        body.isNew ?? false,
        body.isBestSeller ?? false,
      ],
    );

    const productId = Number(productR.rows[0].id);

    for (const variant of body.variants || []) {
      const size = normalizeRequiredText(variant.size, "Size");
      const price = parseNonNegativeNumber(variant.price, "Giá variant");
      const costPrice =
        variant.costPrice != null
          ? parseNonNegativeNumber(variant.costPrice, "Giá vốn variant")
          : 0;

      await client.query(
        `
          INSERT INTO coffee_chain_db.product_variants(
            business_id,
            product_id,
            sku,
            size,
            price,
            cost_price,
            is_active
          )
          VALUES ($1,$2,$3,$4,$5,$6,$7)
        `,
        [
          businessId,
          productId,
          normalizeNullableText(variant.sku),
          size,
          price,
          costPrice,
          variant.isActive ?? true,
        ],
      );
    }

    await client.query("COMMIT");

    return getMarketingMenuProductDetail(businessId, productId);
  } catch (err: any) {
    await client.query("ROLLBACK");
    if (err?.code === "23505") {
      throw new ApiError(409, "Tên món, size hoặc SKU đã tồn tại trong business");
    }
    throw err;
  } finally {
    client.release();
  }
}

export async function updateMarketingMenuProduct(
  businessId: number,
  productId: number,
  body: {
    categoryId?: number | null;
    name?: string;
    imageUrl?: string | null;
    isActive?: boolean;
    isSoldOut?: boolean;
    isNew?: boolean;
    isBestSeller?: boolean;
  },
) {
  const currentR = await pool.query(
    `
      SELECT *
      FROM coffee_chain_db.products
      WHERE id = $1
        AND business_id = $2
      LIMIT 1
    `,
    [productId, businessId],
  );
  const current = currentR.rows[0];
  if (!current) throw new ApiError(404, "Món không tồn tại trong business này");

  const nextCategoryId =
    body.categoryId !== undefined ? body.categoryId : current.category_id;

  if (nextCategoryId != null) {
    const cR = await pool.query(
      `
        SELECT 1
        FROM coffee_chain_db.categories
        WHERE id = $1
          AND business_id = $2
        LIMIT 1
      `,
      [Number(nextCategoryId), businessId],
    );
    if (!cR.rows[0]) throw new ApiError(400, "Category không thuộc business này");
  }

  const nextName =
    body.name != null
      ? normalizeRequiredText(body.name, "Tên món")
      : String(current.name || "").trim();

  try {
    const r = await pool.query(
      `
        UPDATE coffee_chain_db.products
        SET
          category_id = $3,
          name = $4,
          image_url = $5,
          is_active = $6,
          is_sold_out = $7,
          is_new = $8,
          is_best_seller = $9
        WHERE id = $1
          AND business_id = $2
        RETURNING *
      `,
      [
        productId,
        businessId,
        nextCategoryId,
        nextName,
        body.imageUrl !== undefined
          ? normalizeNullableText(body.imageUrl)
          : current.image_url,
        body.isActive !== undefined ? body.isActive : current.is_active,
        body.isSoldOut !== undefined ? body.isSoldOut : current.is_sold_out,
        body.isNew !== undefined ? body.isNew : current.is_new,
        body.isBestSeller !== undefined
          ? body.isBestSeller
          : current.is_best_seller,
      ],
    );

    return r.rows[0];
  } catch (err: any) {
    if (err?.code === "23505") {
      throw new ApiError(409, "Tên món đã tồn tại trong business");
    }
    throw err;
  }
}

export async function toggleMarketingMenuProductActive(
  businessId: number,
  productId: number,
  isActive: boolean,
) {
  const r = await pool.query(
    `
      UPDATE coffee_chain_db.products
      SET is_active = $3
      WHERE id = $1
        AND business_id = $2
      RETURNING *
    `,
    [productId, businessId, isActive],
  );
  if (!r.rows[0]) throw new ApiError(404, "Món không tồn tại trong business này");
  return r.rows[0];
}

export async function toggleMarketingMenuProductSoldOut(
  businessId: number,
  productId: number,
  isSoldOut: boolean,
) {
  const r = await pool.query(
    `
      UPDATE coffee_chain_db.products
      SET is_sold_out = $3
      WHERE id = $1
        AND business_id = $2
      RETURNING *
    `,
    [productId, businessId, isSoldOut],
  );
  if (!r.rows[0]) throw new ApiError(404, "Món không tồn tại trong business này");
  return r.rows[0];
}

export async function createMarketingMenuVariant(
  businessId: number,
  productId: number,
  body: {
    sku?: string | null;
    size: string;
    price: number;
    costPrice?: number;
    isActive?: boolean;
  },
) {
  const pR = await pool.query(
    `
      SELECT 1
      FROM coffee_chain_db.products
      WHERE id = $1
        AND business_id = $2
      LIMIT 1
    `,
    [productId, businessId],
  );
  if (!pR.rows[0]) throw new ApiError(404, "Món không tồn tại trong business này");

  const size = normalizeRequiredText(body.size, "Size");
  const price = parseNonNegativeNumber(body.price, "Giá variant");
  const costPrice =
    body.costPrice != null
      ? parseNonNegativeNumber(body.costPrice, "Giá vốn variant")
      : 0;

  try {
    const r = await pool.query(
      `
        INSERT INTO coffee_chain_db.product_variants(
          business_id,
          product_id,
          sku,
          size,
          price,
          cost_price,
          is_active
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7)
        RETURNING *
      `,
      [
        businessId,
        productId,
        normalizeNullableText(body.sku),
        size,
        price,
        costPrice,
        body.isActive ?? true,
      ],
    );

    return r.rows[0];
  } catch (err: any) {
    if (err?.code === "23505") {
      throw new ApiError(409, "Size hoặc SKU đã tồn tại trong business");
    }
    throw err;
  }
}

export async function updateMarketingMenuVariant(
  businessId: number,
  variantId: number,
  body: {
    sku?: string | null;
    size?: string;
    price?: number;
    costPrice?: number;
    isActive?: boolean;
  },
) {
  const currentR = await pool.query(
    `
      SELECT *
      FROM coffee_chain_db.product_variants
      WHERE id = $1
        AND business_id = $2
      LIMIT 1
    `,
    [variantId, businessId],
  );
  const current = currentR.rows[0];
  if (!current) throw new ApiError(404, "Variant không tồn tại trong business này");

  const nextSize =
    body.size != null
      ? normalizeRequiredText(body.size, "Size")
      : String(current.size || "").trim();

  const nextPrice =
    body.price != null
      ? parseNonNegativeNumber(body.price, "Giá variant")
      : Number(current.price || 0);

  const nextCostPrice =
    body.costPrice != null
      ? parseNonNegativeNumber(body.costPrice, "Giá vốn variant")
      : Number(current.cost_price || 0);

  try {
    const r = await pool.query(
      `
        UPDATE coffee_chain_db.product_variants
        SET
          sku = $3,
          size = $4,
          price = $5,
          cost_price = $6,
          is_active = $7
        WHERE id = $1
          AND business_id = $2
        RETURNING *
      `,
      [
        variantId,
        businessId,
        body.sku !== undefined ? normalizeNullableText(body.sku) : current.sku,
        nextSize,
        nextPrice,
        nextCostPrice,
        body.isActive !== undefined ? body.isActive : current.is_active,
      ],
    );

    return r.rows[0];
  } catch (err: any) {
    if (err?.code === "23505") {
      throw new ApiError(409, "Size hoặc SKU đã tồn tại trong business");
    }
    throw err;
  }
}

export async function toggleMarketingMenuVariantActive(
  businessId: number,
  variantId: number,
  isActive: boolean,
) {
  const r = await pool.query(
    `
      UPDATE coffee_chain_db.product_variants
      SET is_active = $3
      WHERE id = $1
        AND business_id = $2
      RETURNING *
    `,
    [variantId, businessId, isActive],
  );
  if (!r.rows[0]) throw new ApiError(404, "Variant không tồn tại trong business này");
  return r.rows[0];
}

export async function listMarketingMenuIngredients(params: {
  businessId: number;
  keyword?: string;
  isStockCounted?: boolean;
  includeVirtual?: boolean;
  limit?: number;
  offset?: number;
}) {
  const values: any[] = [params.businessId];
  const whereParts: string[] = [`i.business_id = $1`];

  if (params.keyword) {
    values.push(params.keyword.trim());
    whereParts.push(
      `(i.code ILIKE '%' || $${values.length} || '%' OR i.name ILIKE '%' || $${values.length} || '%')`,
    );
  }

  if (typeof params.isStockCounted === "boolean") {
    values.push(params.isStockCounted);
    whereParts.push(`i.is_stock_counted = $${values.length}`);
  }

  if (params.includeVirtual === false) {
    whereParts.push(`i.parent_id IS NULL`);
  }

  values.push(params.limit ?? 300);
  const limitParam = values.length;

  values.push(params.offset ?? 0);
  const offsetParam = values.length;

  const r = await pool.query(
    `
      SELECT
        i.*,
        parent_i.code AS parent_code,
        parent_i.name AS parent_name
      FROM coffee_chain_db.ingredients i
      LEFT JOIN coffee_chain_db.ingredients parent_i
        ON parent_i.id = i.parent_id
       AND parent_i.business_id = i.business_id
      WHERE ${whereParts.join(" AND ")}
      ORDER BY i.category NULLS LAST, i.code ASC, i.id ASC
      LIMIT $${limitParam}
      OFFSET $${offsetParam}
    `,
    values,
  );

  const countValues = values.slice(0, values.length - 2);
  const countR = await pool.query(
    `
      SELECT COUNT(*)::int AS total
      FROM coffee_chain_db.ingredients i
      WHERE ${whereParts.join(" AND ")}
    `,
    countValues,
  );

  return {
    items: r.rows.map(mapIngredient),
    pagination: {
      limit: params.limit ?? 300,
      offset: params.offset ?? 0,
      total: Number(countR.rows[0]?.total || 0),
    },
  };
}

export async function createMarketingMenuIngredient(
  businessId: number,
  body: {
    mode: "DIRECT" | "VIRTUAL";
    code: string;
    name: string;
    category?: string | null;
    storageUnit?: string | null;
    usageUnit?: string | null;
    conversionRatio?: number;
    costPerStorageUnit?: number | null;
    countSheetType: string;
    toleranceBuffer?: number;
    parentIngredientId?: number | null;
    parentInputQty?: number | null;
    virtualOutputQty?: number | null;
  },
) {
  const mode = String(body.mode || "DIRECT").toUpperCase();

  if (mode !== "DIRECT" && mode !== "VIRTUAL") {
    throw new ApiError(400, "mode chỉ nhận DIRECT hoặc VIRTUAL");
  }

  const code = normalizeIngredientCode(body.code);
  const name = normalizeRequiredText(body.name, "Tên nguyên liệu");
  const category = normalizeNullableText(body.category);
  const usageUnit = normalizeRequiredText(body.usageUnit, "Đơn vị sử dụng");
  const storageUnit =
    normalizeNullableText(body.storageUnit) || usageUnit;
  const conversionRatio =
    body.conversionRatio != null
      ? parsePositiveNumber(body.conversionRatio, "Tỷ lệ quy đổi")
      : 1;
  const toleranceBuffer =
    body.toleranceBuffer != null
      ? parseNonNegativeNumber(body.toleranceBuffer, "Tồn kho đệm")
      : 0;
  const costPerStorageUnit =
    body.costPerStorageUnit != null
      ? parseNonNegativeNumber(body.costPerStorageUnit, "Giá vốn")
      : null;
  const countSheetType = normalizeCountSheetType(body.countSheetType);

  let parentId: number | null = null;
  let processingRatio = 1;
  let isStockCounted = true;

  if (mode === "VIRTUAL") {
    parentId = Number(body.parentIngredientId);
    if (!Number.isFinite(parentId) || parentId <= 0) {
      throw new ApiError(400, "Nguyên liệu ảo phải chọn nguyên liệu cha");
    }

    const parentR = await pool.query(
      `
        SELECT *
        FROM coffee_chain_db.ingredients
        WHERE id = $1
          AND business_id = $2
        LIMIT 1
      `,
      [parentId, businessId],
    );

    const parent = parentR.rows[0];
    if (!parent) {
      throw new ApiError(400, "Nguyên liệu cha không thuộc business này");
    }

    if (parent.parent_id != null) {
      throw new ApiError(
        400,
        "Hiện chỉ cho nguyên liệu ảo trỏ về nguyên liệu trực tiếp, không trỏ lồng nhiều tầng",
      );
    }

    const parentInputQty = parsePositiveNumber(
      body.parentInputQty,
      "Số lượng nguyên liệu cha",
    );
    const virtualOutputQty = parsePositiveNumber(
      body.virtualOutputQty,
      "Sản lượng nguyên liệu ảo",
    );

    processingRatio = round4(parentInputQty / virtualOutputQty);
    isStockCounted = false;
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const r = await client.query(
      `
        INSERT INTO coffee_chain_db.ingredients(
          business_id,
          code,
          name,
          category,
          storage_unit,
          usage_unit,
          conversion_ratio,
          parent_id,
          processing_ratio,
          cost_per_storage_unit,
          is_stock_counted,
          tolerance_buffer,
          count_sheet_type
        )
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
        RETURNING *
      `,
      [
        businessId,
        code,
        name,
        category,
        storageUnit,
        usageUnit,
        conversionRatio,
        parentId,
        processingRatio,
        costPerStorageUnit,
        isStockCounted,
        toleranceBuffer,
        countSheetType,
      ],
    );

    const ingredient = r.rows[0];

    if (isStockCounted) {
      await client.query(
        `
          INSERT INTO coffee_chain_db.stock_levels(
            store_id,
            ingredient_id,
            quantity
          )
          SELECT
            s.id,
            $1,
            0
          FROM coffee_chain_db.stores s
          WHERE s.business_id = $2
            AND COALESCE(s.is_active, TRUE) = TRUE
          ON CONFLICT (store_id, ingredient_id) DO NOTHING
        `,
        [Number(ingredient.id), businessId],
      );
    }

    await client.query("COMMIT");

    return mapIngredient({
      ...ingredient,
      parent_code: null,
      parent_name: null,
    });
  } catch (err: any) {
    await client.query("ROLLBACK");

    if (err?.code === "23505") {
      throw new ApiError(409, "Mã nguyên liệu đã tồn tại trong business");
    }

    throw err;
  } finally {
    client.release();
  }
}

export async function listMarketingMenuVariantRecipe(
  businessId: number,
  variantId: number,
) {
  const variantR = await pool.query(
    `
      SELECT
        pv.id,
        pv.size,
        p.id AS product_id,
        p.name AS product_name
      FROM coffee_chain_db.product_variants pv
      JOIN coffee_chain_db.products p
        ON p.id = pv.product_id
       AND p.business_id = pv.business_id
      WHERE pv.id = $1
        AND pv.business_id = $2
      LIMIT 1
    `,
    [variantId, businessId],
  );

  const variant = variantR.rows[0];
  if (!variant) {
    throw new ApiError(404, "Variant không tồn tại trong business này");
  }

  const recipeR = await pool.query(
    `
      SELECT
        pr.id,
        pr.business_id,
        pr.product_variant_id,
        pr.ingredient_id,
        pr.quantity,
        pr.unit_in_recipe,
        i.code AS ingredient_code,
        i.name AS ingredient_name,
        i.category AS ingredient_category,
        i.usage_unit AS ingredient_usage_unit,
        i.parent_id,
        i.processing_ratio,
        parent_i.code AS parent_code,
        parent_i.name AS parent_name
      FROM coffee_chain_db.product_recipes pr
      JOIN coffee_chain_db.ingredients i
        ON i.id = pr.ingredient_id
       AND i.business_id = pr.business_id
      LEFT JOIN coffee_chain_db.ingredients parent_i
        ON parent_i.id = i.parent_id
       AND parent_i.business_id = i.business_id
      WHERE pr.product_variant_id = $1
        AND pr.business_id = $2
      ORDER BY i.category NULLS LAST, i.code ASC, pr.id ASC
    `,
    [variantId, businessId],
  );

  return {
    variant: {
      id: Number(variant.id),
      size: String(variant.size || ""),
      productId: Number(variant.product_id),
      productName: String(variant.product_name || ""),
    },
    lines: recipeR.rows.map(mapRecipeLine),
  };
}

export async function replaceMarketingMenuVariantRecipe(
  businessId: number,
  variantId: number,
  body: {
    lines: Array<{
      ingredientId: number;
      quantity: number;
      unitInRecipe?: string | null;
    }>;
  },
) {
  const variantR = await pool.query(
    `
      SELECT id
      FROM coffee_chain_db.product_variants
      WHERE id = $1
        AND business_id = $2
      LIMIT 1
    `,
    [variantId, businessId],
  );

  if (!variantR.rows[0]) {
    throw new ApiError(404, "Variant không tồn tại trong business này");
  }

  const lines = Array.isArray(body.lines) ? body.lines : [];
  const normalizedLines = lines.map((line, index) => {
    const ingredientId = Number(line.ingredientId);
    if (!Number.isFinite(ingredientId) || ingredientId <= 0) {
      throw new ApiError(400, `Dòng ${index + 1}: nguyên liệu không hợp lệ`);
    }

    const quantity = parsePositiveNumber(
      line.quantity,
      `Dòng ${index + 1}: số lượng`,
    );

    return {
      ingredientId,
      quantity,
      unitInRecipe: normalizeNullableText(line.unitInRecipe),
    };
  });

  const seen = new Set<number>();
  for (const line of normalizedLines) {
    if (seen.has(line.ingredientId)) {
      throw new ApiError(400, "Không được chọn trùng nguyên liệu trong cùng công thức");
    }
    seen.add(line.ingredientId);
  }

  const ingredientIds = normalizedLines.map((x) => x.ingredientId);

  const ingredientR = ingredientIds.length
    ? await pool.query(
        `
          SELECT
            id,
            name,
            usage_unit
          FROM coffee_chain_db.ingredients
          WHERE business_id = $1
            AND id = ANY($2::bigint[])
        `,
        [businessId, ingredientIds],
      )
    : { rows: [] as any[] };

  const ingredientMap = new Map<number, any>();
  for (const row of ingredientR.rows) {
    ingredientMap.set(Number(row.id), row);
  }

  for (const line of normalizedLines) {
    const ingredient = ingredientMap.get(line.ingredientId);
    if (!ingredient) {
      throw new ApiError(
        400,
        `Nguyên liệu ID ${line.ingredientId} không thuộc business này`,
      );
    }

    const expectedUnit = String(ingredient.usage_unit ?? "").trim();
    const inputUnit = String(line.unitInRecipe ?? expectedUnit).trim();

    if (inputUnit !== expectedUnit) {
      throw new ApiError(
        400,
        `Sai đơn vị của ${ingredient.name}: công thức dùng ${inputUnit || "(empty)"} nhưng nguyên liệu dùng ${expectedUnit || "(empty)"}`,
      );
    }

    line.unitInRecipe = expectedUnit || null;
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    await client.query(
      `
        DELETE FROM coffee_chain_db.product_recipes
        WHERE business_id = $1
          AND product_variant_id = $2
      `,
      [businessId, variantId],
    );

    for (const line of normalizedLines) {
      await client.query(
        `
          INSERT INTO coffee_chain_db.product_recipes(
            business_id,
            product_variant_id,
            ingredient_id,
            quantity,
            unit_in_recipe
          )
          VALUES ($1,$2,$3,$4,$5)
        `,
        [
          businessId,
          variantId,
          line.ingredientId,
          line.quantity,
          line.unitInRecipe,
        ],
      );
    }

    await client.query("COMMIT");

    return listMarketingMenuVariantRecipe(businessId, variantId);
  } catch (err: any) {
    await client.query("ROLLBACK");

    if (err?.code === "23505") {
      throw new ApiError(409, "Công thức bị trùng nguyên liệu");
    }

    throw err;
  } finally {
    client.release();
  }
}