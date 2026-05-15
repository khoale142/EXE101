import { pool } from "../../config/db";
import { ApiError } from "../../utils/apiError";

async function resolveBusinessIdForMenu(params?: {
  storeId?: number;
  businessId?: number;
}) {
  const businessId = Number(params?.businessId || 0);
  if (Number.isFinite(businessId) && businessId > 0) return businessId;

  const storeId = Number(params?.storeId || 0);
  if (Number.isFinite(storeId) && storeId > 0) {
    const r = await pool.query(
      `
        SELECT business_id
        FROM coffee_chain_db.stores
        WHERE id = $1
          AND COALESCE(is_active, TRUE) = TRUE
        LIMIT 1
      `,
      [storeId],
    );

    const row = r.rows[0];
    if (!row) throw new ApiError(404, "Store không tồn tại hoặc đã bị khóa");

    return Number(row.business_id);
  }

  const activeBusinesses = await pool.query(
    `
      SELECT id
      FROM coffee_chain_db.businesses
      WHERE status = 'ACTIVE'
      ORDER BY id
      LIMIT 2
    `,
  );

  if (activeBusinesses.rows.length === 1) {
    return Number(activeBusinesses.rows[0].id);
  }

  throw new ApiError(
    400,
    "Missing storeId/businessId. Không thể lấy menu khi có nhiều business.",
  );
}

export async function getPosMenu(params?: { storeId?: number; businessId?: number }) {
  const businessId = await resolveBusinessIdForMenu(params);

  const menuR = await pool.query(
    `
      SELECT
        pv.id AS variant_id,
        pv.size,
        pv.price,
        p.id AS product_id,
        p.name AS product_name,
        p.image_url AS image_url,
        p.is_new,
        p.is_best_seller,
        c.name AS category_name
      FROM coffee_chain_db.product_variants pv
      JOIN coffee_chain_db.products p
        ON p.id = pv.product_id
       AND p.business_id = pv.business_id
      LEFT JOIN coffee_chain_db.categories c
        ON c.id = p.category_id
       AND c.business_id = p.business_id
      WHERE p.business_id = $1
        AND p.is_active = TRUE
        AND COALESCE(p.is_sold_out, FALSE) = FALSE
        AND pv.is_active = TRUE
      ORDER BY c.name NULLS LAST, p.name, pv.size
    `,
    [businessId],
  );

  const catMap = new Map<
    string,
    { key: string; name: string; products: Map<string, any> }
  >();

  for (const row of menuR.rows) {
    const key = String(row.category_name || "OTHERS");
    const name = String(row.category_name || "OTHERS");
    const productName = String(row.product_name || "");

    const variant = {
      id: Number(row.variant_id),
      size: String(row.size),
      price: Number(row.price),
    };

    if (!catMap.has(key)) {
      catMap.set(key, {
        key,
        name,
        products: new Map(),
      });
    }

    const cat = catMap.get(key)!;

    if (!cat.products.has(productName)) {
      cat.products.set(productName, {
        id: Number(row.product_id),
        name: productName,
        imageUrl: row.image_url ? String(row.image_url) : null,
        description: null,
        isNew: Boolean(row.is_new),
        isBestSeller: Boolean(row.is_best_seller),
        variants: [] as any[],
      });
    }

    cat.products.get(productName).variants.push(variant);
  }

  const comboResult = await pool.query(
    `
      SELECT
        cp.id AS combo_id,
        cp.code AS combo_code,
        cp.name AS combo_name,
        cp.description AS combo_description,
        cp.combo_price AS combo_price,
        cp.priority AS combo_priority,
        ci.product_variant_id AS product_variant_id,
        ci.quantity AS quantity,
        pv.size AS size,
        pv.price AS unit_price,
        p.name AS product_name
      FROM coffee_chain_db.combo_products cp
      JOIN coffee_chain_db.combo_items ci
        ON ci.combo_id = cp.id
      JOIN coffee_chain_db.product_variants pv
        ON pv.id = ci.product_variant_id
      JOIN coffee_chain_db.products p
        ON p.id = pv.product_id
       AND p.business_id = pv.business_id
      WHERE cp.is_active = TRUE
        AND p.business_id = $1
        AND NOT EXISTS (
          SELECT 1
          FROM coffee_chain_db.combo_items ci2
          JOIN coffee_chain_db.product_variants pv2
            ON pv2.id = ci2.product_variant_id
          JOIN coffee_chain_db.products p2
            ON p2.id = pv2.product_id
           AND p2.business_id = pv2.business_id
          WHERE ci2.combo_id = cp.id
            AND (
              p2.business_id <> $1
              OR pv2.is_active IS NOT TRUE
              OR p2.is_active IS NOT TRUE
              OR COALESCE(p2.is_sold_out, FALSE) = TRUE
            )
        )
      ORDER BY cp.priority DESC NULLS LAST, cp.id, p.name, pv.size
    `,
    [businessId],
  );

  const comboMap = new Map<
    number,
    {
      id: number;
      code: string;
      name: string;
      description: string | null;
      comboPrice: number;
      priority: number;
      items: Array<{
        productVariantId: number;
        productName: string;
        size: string;
        unitPrice: number;
        quantity: number;
      }>;
    }
  >();

  for (const row of comboResult.rows) {
    const comboId = Number(row.combo_id);

    if (!comboMap.has(comboId)) {
      comboMap.set(comboId, {
        id: comboId,
        code: String(row.combo_code || ""),
        name: String(row.combo_name || ""),
        description: row.combo_description
          ? String(row.combo_description)
          : null,
        comboPrice: Number(row.combo_price || 0),
        priority: Number(row.combo_priority || 0),
        items: [],
      });
    }

    comboMap.get(comboId)!.items.push({
      productVariantId: Number(row.product_variant_id),
      productName: String(row.product_name || ""),
      size: String(row.size || ""),
      unitPrice: Number(row.unit_price || 0),
      quantity: Number(row.quantity || 1),
    });
  }

  return {
    businessId,
    categories: Array.from(catMap.values()).map((c) => ({
      key: c.key,
      name: c.name,
      products: Array.from(c.products.values()),
    })),
    combos: Array.from(comboMap.values()),
  };
}