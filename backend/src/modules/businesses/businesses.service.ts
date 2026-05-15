import { pool } from "../../config/db";
import { ApiError } from "../../utils/apiError";
import type { Portal } from "../../utils/jwt";

export type AuthBusinessStoreItem = {
  id: number;
  code?: string;
  name: string;
};

export type AuthBusinessItem = {
  id: number;
  code: string;
  name: string;
  roleCode?: string;
  stores?: AuthBusinessStoreItem[];
};

function mapStores(value: unknown): AuthBusinessStoreItem[] {
  if (!Array.isArray(value)) return [];

  return value
    .map((item: any) => {
      const id = Number(item?.id);
      if (!Number.isFinite(id) || id <= 0) return null;

      return {
        id,
        code: item?.code ? String(item.code) : undefined,
        name: String(item?.name || "").trim() || `Store #${id}`,
      };
    })
    .filter(Boolean) as AuthBusinessStoreItem[];
}

function isPlatformRole(roles: string[]) {
  return roles.includes("admin") || roles.includes("auditor");
}

function platformRoleCode(roles: string[]) {
  if (roles.includes("admin")) return "platform_admin";
  if (roles.includes("auditor")) return "platform_auditor";
  return "platform";
}

async function hasActiveBusinessUser(params: {
  userId: number;
  businessId: number;
  portal: Portal;
}): Promise<boolean> {
  if (params.portal !== "OFFICE") return false;

  const result = await pool.query(
    `
      SELECT 1
      FROM business_users bu
      INNER JOIN businesses b ON b.id = bu.business_id
      WHERE bu.user_id = $1
        AND bu.business_id = $2
        AND bu.status = 'ACTIVE'
        AND b.status = 'ACTIVE'
      LIMIT 1
    `,
    [params.userId, params.businessId],
  );

  return result.rows.length > 0;
}

export async function getMyBusinessesForUser(params: {
  userId: number;
  portal: Portal;
  roles: string[];
  storeIds?: number[];
}): Promise<AuthBusinessItem[]> {
  const roles = params.roles || [];
  const storeIds = params.storeIds || [];

  if (params.portal === "CUSTOMER") {
    return [];
  }

  if (isPlatformRole(roles)) {
    const r = await pool.query(
      `
        SELECT
          b.id,
          b.code,
          b.name,
          COALESCE(
            json_agg(
              json_build_object(
                'id', s.id,
                'code', s.code,
                'name', s.name
              )
              ORDER BY s.name, s.id
            ) FILTER (WHERE s.id IS NOT NULL),
            '[]'::json
          ) AS stores
        FROM businesses b
        LEFT JOIN stores s ON s.business_id = b.id
        WHERE b.status = 'ACTIVE'
        GROUP BY b.id, b.code, b.name
        ORDER BY b.name, b.id
      `,
    );

    return r.rows.map((row) => ({
      id: Number(row.id),
      code: String(row.code),
      name: String(row.name),
      roleCode: platformRoleCode(roles),
      stores: mapStores(row.stores),
    }));
  }

  const businessUserR = await pool.query(
    `
      SELECT
        b.id,
        b.code,
        b.name,
        bu.role_code,
        COALESCE(
          json_agg(
            json_build_object(
              'id', s.id,
              'code', s.code,
              'name', s.name
            )
            ORDER BY s.name, s.id
          ) FILTER (WHERE s.id IS NOT NULL),
          '[]'::json
        ) AS stores
      FROM business_users bu
      INNER JOIN businesses b ON b.id = bu.business_id
      LEFT JOIN stores s ON s.business_id = b.id
      WHERE bu.user_id = $1
        AND bu.status = 'ACTIVE'
        AND b.status = 'ACTIVE'
      GROUP BY b.id, b.code, b.name, bu.role_code
      ORDER BY b.name, b.id
    `,
    [params.userId],
  );

  if (businessUserR.rows.length > 0) {
    return businessUserR.rows.map((row) => ({
      id: Number(row.id),
      code: String(row.code),
      name: String(row.name),
      roleCode: String(row.role_code),
      stores: mapStores(row.stores),
    }));
  }

  if (storeIds.length === 0) {
    return [];
  }

  const storeR = await pool.query(
    `
      SELECT
        b.id,
        b.code,
        b.name,
        COALESCE(
          json_agg(
            json_build_object(
              'id', s.id,
              'code', s.code,
              'name', s.name
            )
            ORDER BY s.name, s.id
          ) FILTER (WHERE s.id IS NOT NULL),
          '[]'::json
        ) AS stores
      FROM stores s
      INNER JOIN businesses b ON b.id = s.business_id
      WHERE s.id = ANY($1::bigint[])
        AND b.status = 'ACTIVE'
      GROUP BY b.id, b.code, b.name
      ORDER BY b.name, b.id
    `,
    [storeIds],
  );

  return storeR.rows.map((row) => ({
    id: Number(row.id),
    code: String(row.code),
    name: String(row.name),
    roleCode: params.portal === "POS" ? "pos_context" : "store_context",
    stores: mapStores(row.stores),
  }));
}

export async function getBusinessStoresForUser(params: {
  userId: number;
  businessId: number;
  portal: Portal;
  roles: string[];
  storeIds?: number[];
}) {
  const roles = params.roles || [];
  const storeIds = params.storeIds || [];

  const businesses = await getMyBusinessesForUser({
    userId: params.userId,
    portal: params.portal,
    roles,
    storeIds,
  });

  const allowed = businesses.some((b) => b.id === params.businessId);
  if (!allowed) {
    throw new ApiError(403, "Bạn không có quyền truy cập business này");
  }

  const canSeeAllStores =
    isPlatformRole(roles) ||
    (await hasActiveBusinessUser({
      userId: params.userId,
      businessId: params.businessId,
      portal: params.portal,
    }));

  if (canSeeAllStores) {
    const r = await pool.query(
      `
        SELECT
          id,
          code,
          name
        FROM stores
        WHERE business_id = $1
          AND is_active = true
        ORDER BY name, id
      `,
      [params.businessId],
    );

    return r.rows.map((row) => ({
      id: Number(row.id),
      code: row.code ? String(row.code) : undefined,
      name: String(row.name || "").trim() || `Store #${Number(row.id)}`,
    }));
  }

  const r = await pool.query(
    `
      SELECT
        s.id,
        s.code,
        s.name
      FROM user_stores us
      INNER JOIN stores s ON s.id = us.store_id
      WHERE us.user_id = $1
        AND s.business_id = $2
        AND s.is_active = true
      ORDER BY s.name, s.id
    `,
    [params.userId, params.businessId],
  );

  return r.rows.map((row) => ({
    id: Number(row.id),
    code: row.code ? String(row.code) : undefined,
    name: String(row.name || "").trim() || `Store #${Number(row.id)}`,
  }));
}
