import { ApiError } from "../../utils/apiError";

type RecipeRow = {
  product_variant_id: number;
  recipe_ingredient_id: number;
  recipe_ingredient_name: string;
  recipe_usage_unit: string | null;
  unit_in_recipe: string | null;
  quantity: number;
  parent_id: number | null;
  processing_ratio: number | null;
  target_ingredient_id: number;
  target_ingredient_name: string;
  target_is_stock_counted: boolean;
};

function round4(value: number) {
  return Math.round(Number(value || 0) * 10000) / 10000;
}

async function getAllowNegativeStock(client: any): Promise<boolean> {
  const r = await client.query(
    `
    SELECT value
    FROM coffee_chain_db.app_settings
    WHERE key = 'allow_negative_stock'
    LIMIT 1
    `,
  );

  const raw = String(r.rows[0]?.value ?? "true")
    .trim()
    .toLowerCase();

  return raw === "true" || raw === "1" || raw === "yes";
}

export async function deductInventoryForOrder(params: {
  client: any;
  storeId: number;
  orderId: number;
  items: Array<{ productVariantId: number; quantity: number }>;
  actorUserId?: number | null;
}) {
  const { client, storeId, orderId, items, actorUserId = null } = params;
  if (!items.length) return;

  const existedR = await client.query(
    `
      SELECT 1
      FROM coffee_chain_db.inventory_transactions
      WHERE type = 'sale'
        AND reference_table = 'orders'
        AND reference_id = $1
      LIMIT 1
    `,
    [orderId],
  );

  if (existedR.rows[0]) return;

  const cleanItems = items
    .map((x) => ({
      productVariantId: Number(x.productVariantId),
      quantity: Number(x.quantity),
    }))
    .filter(
      (x) =>
        Number.isFinite(x.productVariantId) &&
        x.productVariantId > 0 &&
        Number.isFinite(x.quantity) &&
        x.quantity > 0,
    );

  if (!cleanItems.length) return;

  const variantIds = Array.from(
    new Set(cleanItems.map((x) => Number(x.productVariantId))),
  );

  const recipeR = await client.query(
    `
      SELECT
        pr.product_variant_id,
        pr.ingredient_id AS recipe_ingredient_id,
        i.name AS recipe_ingredient_name,
        i.usage_unit AS recipe_usage_unit,
        pr.unit_in_recipe,
        pr.quantity,
        i.parent_id,
        i.processing_ratio,
        COALESCE(parent_i.id, i.id) AS target_ingredient_id,
        COALESCE(parent_i.name, i.name) AS target_ingredient_name,
        COALESCE(parent_i.is_stock_counted, i.is_stock_counted, FALSE) AS target_is_stock_counted
      FROM coffee_chain_db.product_recipes pr
      JOIN coffee_chain_db.ingredients i
        ON i.id = pr.ingredient_id
      LEFT JOIN coffee_chain_db.ingredients parent_i
        ON parent_i.id = i.parent_id
      WHERE pr.product_variant_id = ANY($1::bigint[])
    `,
    [variantIds],
  );

  const recipes = recipeR.rows as RecipeRow[];

  const recipeByVariant = new Map<number, RecipeRow[]>();
  for (const r of recipes) {
    const variantId = Number(r.product_variant_id);
    const arr = recipeByVariant.get(variantId) || [];
    arr.push(r);
    recipeByVariant.set(variantId, arr);
  }

  const needByIng = new Map<number, number>();
  const nameByIng = new Map<number, string>();
  const countedIngIds = new Set<number>();

  for (const item of cleanItems) {
    const rs = recipeByVariant.get(Number(item.productVariantId)) || [];
    if (!rs.length) continue;

    for (const rr of rs) {
      const recipeUnit = String(rr.unit_in_recipe ?? "").trim();
      const usageUnit = String(rr.recipe_usage_unit ?? "").trim();

      if (recipeUnit !== usageUnit) {
        throw new ApiError(
          400,
          `Recipe unit mismatch for ingredient ${rr.recipe_ingredient_name}: recipe unit=${
            recipeUnit || "(empty)"
          } but usage_unit=${usageUnit || "(empty)"}`,
        );
      }

      const baseUsage = round4(Number(rr.quantity) * Number(item.quantity));
      if (!Number.isFinite(baseUsage) || baseUsage <= 0) continue;

      let finalUsage = baseUsage;

      if (rr.parent_id != null) {
        const ratio = Number(rr.processing_ratio);
        if (!Number.isFinite(ratio) || ratio <= 0) {
          throw new ApiError(
            400,
            `Invalid processing_ratio for ingredient ${rr.recipe_ingredient_name}`,
          );
        }

        finalUsage = round4(baseUsage * ratio);
      }

      const targetIngredientId = Number(rr.target_ingredient_id);
      if (!Number.isFinite(targetIngredientId) || targetIngredientId <= 0) {
        throw new ApiError(
          400,
          `Invalid target ingredient for recipe ingredient ${rr.recipe_ingredient_name}`,
        );
      }

      needByIng.set(
        targetIngredientId,
        round4((needByIng.get(targetIngredientId) || 0) + finalUsage),
      );

      nameByIng.set(
        targetIngredientId,
        String(rr.target_ingredient_name || `ingredient#${targetIngredientId}`),
      );

      if (Boolean(rr.target_is_stock_counted)) {
        countedIngIds.add(targetIngredientId);
      }
    }
  }

  if (needByIng.size === 0) return;

  const allowNeg = await getAllowNegativeStock(client);

  if (!allowNeg && countedIngIds.size > 0) {
    const countedIds = Array.from(countedIngIds);

    const stockR = await client.query(
      `
        SELECT
          ingredient_id,
          quantity
        FROM coffee_chain_db.stock_levels
        WHERE store_id = $1
          AND ingredient_id = ANY($2::bigint[])
      `,
      [storeId, countedIds],
    );

    const stockMap = new Map<number, number>();
    for (const s of stockR.rows) {
      stockMap.set(Number(s.ingredient_id), Number(s.quantity));
    }

    for (const ingId of countedIds) {
      const need = Number(needByIng.get(ingId) || 0);
      const cur = Number(stockMap.get(ingId) ?? 0);

      if (cur - need < 0) {
        const ingName = nameByIng.get(ingId) || `ingredient#${ingId}`;
        throw new ApiError(
          409,
          `Khong du ton kho: ${ingName} (con ${cur}, can ${need})`,
        );
      }
    }
  }

  for (const [ingredientId, needQty] of needByIng.entries()) {
    const ingName =
      nameByIng.get(Number(ingredientId)) || `ingredient#${ingredientId}`;

    await client.query(
      `
        INSERT INTO coffee_chain_db.inventory_transactions
          (
            store_id,
            ingredient_id,
            user_id,
            type,
            quantity_change,
            reference_table,
            reference_id,
            reason
          )
        VALUES
          ($1, $2, $3, 'sale', $4, 'orders', $5, $6)
      `,
      [
        storeId,
        Number(ingredientId),
        actorUserId,
        -Math.abs(Number(needQty)),
        orderId,
        `Order#${orderId} - ${ingName}`,
      ],
    );
  }
}

export async function deductInventoryForDisposalOrder(params: {
  client: any;
  storeId: number;
  disposalOrderId: number;
  actorUserId: number;
}) {
  const { client, storeId, disposalOrderId, actorUserId } = params;

  type AggregatedDisposalRow = {
    ingredient_id: number;
    ingredient_name_snapshot: string;
    quantity_to_deduct: number;
    is_stock_counted: boolean;
  };

  const lineR = await client.query(
    `
      SELECT
        l.ingredient_id,
        MIN(l.ingredient_name_snapshot) AS ingredient_name_snapshot,
        SUM(ABS(COALESCE(l.quantity_to_deduct, 0)))::numeric AS quantity_to_deduct,
        BOOL_OR(COALESCE(i.is_stock_counted, FALSE)) AS is_stock_counted
      FROM coffee_chain_db.inventory_disposal_order_lines l
      JOIN coffee_chain_db.ingredients i
        ON i.id = l.ingredient_id
      WHERE l.disposal_order_id = $1
      GROUP BY l.ingredient_id
      ORDER BY l.ingredient_id ASC
    `,
    [disposalOrderId],
  );

  const lines = lineR.rows as AggregatedDisposalRow[];

  if (!lines.length) {
    throw new ApiError(400, "Lệnh hủy chưa có line để trừ kho");
  }

  const needByIng = new Map<number, number>();
  const nameByIng = new Map<number, string>();
  const countedIngIds: number[] = [];

  for (const line of lines) {
    const ingId = Number(line.ingredient_id);
    const qty = Math.abs(Number(line.quantity_to_deduct) || 0);

    if (!Number.isFinite(ingId) || ingId <= 0) continue;
    if (!Number.isFinite(qty) || qty <= 0) continue;

    needByIng.set(ingId, qty);
    nameByIng.set(
      ingId,
      String(line.ingredient_name_snapshot || `ingredient#${ingId}`),
    );

    if (Boolean(line.is_stock_counted)) {
      countedIngIds.push(ingId);
    }
  }

  if (needByIng.size === 0) {
    throw new ApiError(400, "Lệnh hủy không có số lượng hợp lệ để trừ kho");
  }

  const allowNeg = await getAllowNegativeStock(client);

  if (!allowNeg && countedIngIds.length) {
    const stockR = await client.query(
      `
        SELECT ingredient_id, quantity
        FROM coffee_chain_db.stock_levels
        WHERE store_id = $1
          AND ingredient_id = ANY($2::bigint[])
      `,
      [storeId, countedIngIds],
    );

    const stockMap = new Map<number, number>();
    for (const row of stockR.rows) {
      stockMap.set(Number(row.ingredient_id), Number(row.quantity));
    }

    for (const ingId of countedIngIds) {
      const need = Number(needByIng.get(ingId) || 0);
      const cur = Number(stockMap.get(ingId) ?? 0);

      if (cur - need < 0) {
        const ingName = nameByIng.get(ingId) || `ingredient#${ingId}`;
        throw new ApiError(
          409,
          `Không đủ tồn kho để hủy: ${ingName} (còn ${cur}, cần ${need})`,
        );
      }
    }
  }

  try {
    for (const [ingredientId, needQty] of needByIng.entries()) {
      const ingName =
        nameByIng.get(Number(ingredientId)) || `ingredient#${ingredientId}`;

      await client.query(
        `
          INSERT INTO coffee_chain_db.inventory_transactions
            (
              store_id,
              ingredient_id,
              user_id,
              type,
              quantity_change,
              reference_table,
              reference_id,
              reason
            )
          VALUES
            ($1, $2, $3, 'waste', $4, 'inventory_disposal_orders', $5, $6)
        `,
        [
          storeId,
          Number(ingredientId),
          actorUserId,
          -Math.abs(Number(needQty)),
          disposalOrderId,
          `DisposalOrder#${disposalOrderId} - ${ingName}`,
        ],
      );
    }
  } catch (err: any) {
    const detail = err?.detail ? ` | ${err.detail}` : "";
    const hint = err?.hint ? ` | ${err.hint}` : "";
    const message = err?.message || "Unknown database error";

    throw new ApiError(
      400,
      `Không thể duyệt lệnh hủy. Lỗi trừ kho: ${message}${detail}${hint}`,
    );
  }
}