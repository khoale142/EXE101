import { Request, Response, NextFunction } from "express";
import { pool } from "../config/db";

type ScopeGuardOptions = {
  allowPlatformAdmin?: boolean;
  allowPlatformAuditor?: boolean;
};

const DEFAULT_OPTIONS: Required<ScopeGuardOptions> = {
  allowPlatformAdmin: true,
  allowPlatformAuditor: true,
};

function getRoles(req: Request): string[] {
  return req.user?.roles || [];
}

function getUserId(req: Request): number | null {
  const userId = Number(req.user?.sub);
  return Number.isFinite(userId) && userId > 0 ? userId : null;
}

function hasRole(req: Request, role: string): boolean {
  return getRoles(req).includes(role);
}

function isPlatformAllowed(req: Request, options?: ScopeGuardOptions): boolean {
  const merged = { ...DEFAULT_OPTIONS, ...(options || {}) };

  if (merged.allowPlatformAdmin && hasRole(req, "admin")) return true;
  if (merged.allowPlatformAuditor && hasRole(req, "auditor")) return true;

  return false;
}

function readPositiveParam(req: Request, paramName: string): number | null {
  const value = Number(req.params[paramName]);
  return Number.isFinite(value) && value > 0 ? value : null;
}

async function hasActiveBusinessUserScope(
  userId: number,
  businessId: number,
): Promise<boolean> {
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
    [userId, businessId],
  );

  return result.rows.length > 0;
}

async function hasAssignedStoreInBusiness(
  userId: number,
  businessId: number,
): Promise<boolean> {
  const result = await pool.query(
    `
      SELECT 1
      FROM user_stores us
      INNER JOIN stores s ON s.id = us.store_id
      INNER JOIN businesses b ON b.id = s.business_id
      WHERE us.user_id = $1
        AND s.business_id = $2
        AND COALESCE(s.is_active, true) = true
        AND b.status = 'ACTIVE'
      LIMIT 1
    `,
    [userId, businessId],
  );

  return result.rows.length > 0;
}

async function hasAssignedStoreScope(
  userId: number,
  storeId: number,
): Promise<boolean> {
  const result = await pool.query(
    `
      SELECT 1
      FROM user_stores us
      INNER JOIN stores s ON s.id = us.store_id
      WHERE us.user_id = $1
        AND us.store_id = $2
        AND COALESCE(s.is_active, true) = true
      LIMIT 1
    `,
    [userId, storeId],
  );

  return result.rows.length > 0;
}

async function hasBusinessUserStoreScope(
  userId: number,
  storeId: number,
): Promise<boolean> {
  const result = await pool.query(
    `
      SELECT 1
      FROM business_users bu
      INNER JOIN businesses b ON b.id = bu.business_id
      INNER JOIN stores s ON s.business_id = b.id
      WHERE bu.user_id = $1
        AND s.id = $2
        AND bu.status = 'ACTIVE'
        AND b.status = 'ACTIVE'
        AND COALESCE(s.is_active, true) = true
      LIMIT 1
    `,
    [userId, storeId],
  );

  return result.rows.length > 0;
}

export function requireBusinessScopeFromParam(
  paramName = "businessId",
  options?: ScopeGuardOptions,
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const businessId = readPositiveParam(req, paramName);
      if (!businessId) {
        return res.status(400).json({ message: "Invalid business id" });
      }

      const userId = getUserId(req);
      if (!userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      if (isPlatformAllowed(req, options)) {
        return next();
      }

      const hasBusinessScope = await hasActiveBusinessUserScope(
        userId,
        businessId,
      );
      if (hasBusinessScope) {
        return next();
      }

      const hasStoreScope = await hasAssignedStoreInBusiness(
        userId,
        businessId,
      );
      if (hasStoreScope) {
        return next();
      }

      return res.status(403).json({ message: "Forbidden (business scope)" });
    } catch (error) {
      next(error);
    }
  };
}

export function requireStoreScopeFromParam(
  paramName = "storeId",
  options?: ScopeGuardOptions,
) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const storeId = readPositiveParam(req, paramName);
      if (!storeId) {
        return res.status(400).json({ message: "Invalid store id" });
      }

      const userId = getUserId(req);
      if (!userId) {
        return res.status(401).json({ message: "Unauthorized" });
      }

      if (isPlatformAllowed(req, options)) {
        return next();
      }

      const hasDirectStoreScope = await hasAssignedStoreScope(userId, storeId);
      if (hasDirectStoreScope) {
        return next();
      }

      const hasBusinessStoreScope = await hasBusinessUserStoreScope(
        userId,
        storeId,
      );
      if (hasBusinessStoreScope) {
        return next();
      }

      return res.status(403).json({ message: "Forbidden (store scope)" });
    } catch (error) {
      next(error);
    }
  };
}
