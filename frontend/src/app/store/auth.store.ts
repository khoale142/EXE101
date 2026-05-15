import { create } from "zustand";
import { token } from "../../lib/token";
import { authApi } from "../../features/auth/api/auth.api";
import { memberApi } from "../../features/member/api/member.api";

export type Portal = "CUSTOMER" | "STORE" | "OFFICE" | "POS";

export type AuthStoreItem = {
  id: number;
  code?: string;
  name: string;
};

export type AuthBusinessItem = {
  id: number;
  code?: string;
  name: string;
  roleCode?: string;
  stores?: AuthStoreItem[];
};

export type AuthUser = {
  id?: number;
  sub: string;
  username?: string;
  fullName?: string;
  portal: Portal;
  roles?: string[];
  storeIds?: number[];
  storeId?: number;
  storeName?: string;
  stores?: AuthStoreItem[];
  businessIds?: number[];
  currentBusinessId?: number;
  currentBusinessName?: string;
  businesses?: AuthBusinessItem[];
};

export type CustomerCheckinFlash = {
  today: string;
  streak: number;
  pointsAwarded: number;
};

type AuthState = {
  user: AuthUser | null;
  hydrated: boolean;
  customerCheckinFlash: CustomerCheckinFlash | null;
  hydrateFromStorage: () => Promise<void>;
  setTokensAndUser: (
    accessToken: string,
    refreshToken: string,
    user: AuthUser,
  ) => void;
  dismissCustomerCheckinFlash: () => void;
  logout: () => void;
};

const USER_KEY = "cc_user";

function normalizePortal(value: unknown): Portal | undefined {
  if (typeof value !== "string") return undefined;
  const upper = value.trim().toUpperCase();
  if (
    upper === "CUSTOMER" ||
    upper === "STORE" ||
    upper === "OFFICE" ||
    upper === "POS"
  ) {
    return upper;
  }
  return undefined;
}

function normalizeStores(stores?: AuthStoreItem[]) {
  if (!Array.isArray(stores)) return undefined;

  const map = new Map<number, AuthStoreItem>();

  for (const item of stores) {
    const id = Number(item?.id);
    if (!Number.isFinite(id) || id <= 0) continue;

    const code = item?.code ? String(item.code).trim() : undefined;
    const rawName = item?.name ? String(item.name).trim() : "";
    const name = rawName || `Store #${id}`;

    map.set(id, {
      id,
      code,
      name,
    });
  }

  return Array.from(map.values());
}

function normalizeBusinesses(businesses?: AuthBusinessItem[]) {
  if (!Array.isArray(businesses)) return undefined;

  const map = new Map<number, AuthBusinessItem>();

  for (const item of businesses) {
    const id = Number(item?.id);
    if (!Number.isFinite(id) || id <= 0) continue;

    const code = item?.code ? String(item.code).trim() : undefined;
    const rawName = item?.name ? String(item.name).trim() : "";
    const name = rawName || `Business #${id}`;
    const roleCode = item?.roleCode ? String(item.roleCode).trim() : undefined;

    map.set(id, {
      id,
      code,
      name,
      roleCode,
      stores: normalizeStores(item?.stores),
    });
  }

  const list = Array.from(map.values());
  return list.length > 0 ? list : undefined;
}

function normalizeBusinessIds(businessIds?: number[]) {
  if (!Array.isArray(businessIds)) return undefined;

  const unique = Array.from(
    new Set(
      businessIds
        .map((x) => Number(x))
        .filter((x) => Number.isFinite(x) && x > 0),
    ),
  );

  return unique.length > 0 ? unique : undefined;
}

function normalizeStoreIds(storeIds?: number[]) {
  if (!Array.isArray(storeIds)) return undefined;

  const unique = Array.from(
    new Set(
      storeIds.map((x) => Number(x)).filter((x) => Number.isFinite(x) && x > 0),
    ),
  );

  return unique.length > 0 ? unique : undefined;
}

function normalizeRoles(roles?: string[]) {
  if (!Array.isArray(roles)) return undefined;

  const unique = Array.from(
    new Set(roles.map((item) => String(item || "").trim()).filter(Boolean)),
  );

  return unique.length > 0 ? unique : undefined;
}

function normalizeUser(user: AuthUser): AuthUser {
  const portal = normalizePortal(user.portal) || user.portal;
  const stores = normalizeStores(user.stores);
  const storeIds = normalizeStoreIds(
    user.storeIds && user.storeIds.length > 0
      ? user.storeIds
      : stores?.map((x) => x.id),
  );

  const businesses = normalizeBusinesses(user.businesses);
  const businessIds = normalizeBusinessIds(
    user.businessIds && user.businessIds.length > 0
      ? user.businessIds
      : businesses?.map((x) => x.id),
  );

  let storeId = user.storeId;
  let storeName = user.storeName?.trim() || undefined;

  if (
    (!storeId || !storeName) &&
    Array.isArray(stores) &&
    stores.length === 1
  ) {
    storeId = storeId || stores[0].id;
    storeName = storeName || stores[0].name || `Store #${stores[0].id}`;
  }

  if (
    (!storeId || !storeName) &&
    Array.isArray(storeIds) &&
    storeIds.length === 1
  ) {
    storeId = storeId || storeIds[0];
    storeName = storeName || `Store #${storeIds[0]}`;
  }

  let currentBusinessId = user.currentBusinessId;
  let currentBusinessName = user.currentBusinessName?.trim() || undefined;

  if (
    (!currentBusinessId || !currentBusinessName) &&
    Array.isArray(businesses) &&
    businesses.length === 1
  ) {
    currentBusinessId = currentBusinessId || businesses[0].id;
    currentBusinessName =
      currentBusinessName || businesses[0].name || `Business #${businesses[0].id}`;
  }

  if (
    (!currentBusinessId || !currentBusinessName) &&
    Array.isArray(businessIds) &&
    businessIds.length === 1
  ) {
    currentBusinessId = currentBusinessId || businessIds[0];
    currentBusinessName = currentBusinessName || `Business #${businessIds[0]}`;
  }

  return {
    ...user,
    portal,
    roles: normalizeRoles(user.roles),
    storeIds,
    storeId,
    storeName,
    stores,
    businessIds,
    currentBusinessId,
    currentBusinessName,
    businesses,
  };
}

function readStoredUser(): AuthUser | null {
  const raw = localStorage.getItem(USER_KEY);
  if (!raw) return null;

  try {
    return normalizeUser(JSON.parse(raw) as AuthUser);
  } catch {
    localStorage.removeItem(USER_KEY);
    return null;
  }
}

function persistUser(user: AuthUser | null) {
  if (!user) {
    localStorage.removeItem(USER_KEY);
    return;
  }

  localStorage.setItem(USER_KEY, JSON.stringify(normalizeUser(user)));
}

function extractUserFromMePayload(
  payload: any,
  fallback: AuthUser | null,
): AuthUser | null {
  const raw =
    payload?.user ??
    payload?.customer ??
    payload?.data?.user ??
    payload?.data?.customer ??
    payload;
  if (!raw || typeof raw !== "object") {
    return fallback ? normalizeUser(fallback) : null;
  }

  const idValue = raw.id ?? raw.userId ?? raw.customerId ?? fallback?.id;
  const id = Number(idValue);

  const subValue =
    raw.sub ?? raw.id ?? raw.userId ?? raw.customerId ?? fallback?.sub;
  const sub = subValue != null ? String(subValue) : "";

  const portal =
    normalizePortal(raw.portal) ||
    normalizePortal(raw.user?.portal) ||
    normalizePortal(raw.customer?.portal) ||
    fallback?.portal;

  if (!portal || !sub) {
    return fallback ? normalizeUser(fallback) : null;
  }

  const stores = normalizeStores(
    Array.isArray(raw.stores)
      ? raw.stores
      : Array.isArray(raw.storeList)
        ? raw.storeList
        : fallback?.stores,
  );

  const storeIds = normalizeStoreIds(
    Array.isArray(raw.storeIds)
      ? raw.storeIds
      : Array.isArray(stores)
        ? stores.map((item) => item.id)
        : fallback?.storeIds,
  );

  const businesses = normalizeBusinesses(
    Array.isArray(raw.businesses)
      ? raw.businesses
      : Array.isArray(raw.businessList)
        ? raw.businessList
        : fallback?.businesses,
  );

  const businessIds = normalizeBusinessIds(
    Array.isArray(raw.businessIds)
      ? raw.businessIds
      : Array.isArray(businesses)
        ? businesses.map((item) => item.id)
        : fallback?.businessIds,
  );

  const roles = normalizeRoles(
    Array.isArray(raw.roles) ? raw.roles : fallback?.roles,
  );

  const nextUser: AuthUser = {
    id: Number.isFinite(id) ? id : fallback?.id,
    sub,
    username:
      (typeof raw.username === "string" && raw.username.trim()) ||
      (typeof raw.email === "string" && raw.email.trim()) ||
      fallback?.username,
    fullName:
      (typeof raw.fullName === "string" && raw.fullName.trim()) ||
      (typeof raw.name === "string" && raw.name.trim()) ||
      [raw.firstName, raw.lastName].filter(Boolean).join(" ").trim() ||
      fallback?.fullName,
    portal,
    roles,
    storeIds,
    storeId: Number(raw.storeId) || fallback?.storeId,
    storeName:
      (typeof raw.storeName === "string" && raw.storeName.trim()) ||
      (typeof raw.store?.name === "string" && raw.store.name.trim()) ||
      fallback?.storeName,
    stores,
    businessIds,
    currentBusinessId: Number(raw.currentBusinessId) || fallback?.currentBusinessId,
    currentBusinessName:
      (typeof raw.currentBusinessName === "string" &&
        raw.currentBusinessName.trim()) ||
      (typeof raw.business?.name === "string" && raw.business.name.trim()) ||
      fallback?.currentBusinessName,
    businesses,
  };

  return normalizeUser(nextUser);
}

async function tryRestoreCustomerDailyCheckin(
  user: AuthUser | null,
): Promise<CustomerCheckinFlash | null> {
  if (!user || user.portal !== "CUSTOMER") return null;

  try {
    const statusRes = await memberApi.getRewardsCheckin();
    if (statusRes.checkin?.checkedInToday) return null;

    const result = await memberApi.postRewardsCheckin();
    if (!result?.ok) return null;

    return {
      today: result.today,
      streak: Number(result.streak || 1),
      pointsAwarded: Number(result.pointsAwarded || 0),
    };
  } catch {
    return null;
  }
}

export const storeRoleToBasePath = (roles?: string[]) => {
  const list = roles || [];
  if (list.includes("store_manager")) return "/store/manager";
  if (list.includes("shift_leader") || list.includes("staff"))
    return "/store/staff";
  return "/store";
};

export const officeRoleToBasePath = (roles?: string[]) => {
  const list = roles || [];
  if (list.includes("admin") || list.includes("auditor"))
    return "/office/audit";
  if (list.includes("district_manager")) return "/office/dm";
  if (list.includes("marketing_sale")) return "/office/marketing";
  if (list.includes("hr_manager")) return "/office/hr";
  return "/office";
};

export const portalToBasePath = (p: Portal, roles?: string[]) => {
  switch (p) {
    case "CUSTOMER":
      return "/customer";
    case "STORE":
      return storeRoleToBasePath(roles);
    case "OFFICE":
      return officeRoleToBasePath(roles);
    case "POS":
      return "/pos";
    default:
      return "/";
  }
};

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  hydrated: false,
  customerCheckinFlash: null,

  hydrateFromStorage: async () => {
    const hasToken = Boolean(token.getAccess() || token.getRefresh());
    const storedUser = readStoredUser();

    if (!hasToken) {
      if (storedUser) persistUser(null);
      set({ user: null, hydrated: true, customerCheckinFlash: null });
      return;
    }

    if (storedUser) {
      set({ user: storedUser, hydrated: false });
    }

    try {
      const meData = await authApi.me();
      const resolvedUser = extractUserFromMePayload(meData, storedUser);

      if (!resolvedUser) {
        token.clear();
        persistUser(null);
        set({ user: null, hydrated: true, customerCheckinFlash: null });
        return;
      }

      persistUser(resolvedUser);
      const checkinFlash = await tryRestoreCustomerDailyCheckin(resolvedUser);
      set(() => ({
        user: resolvedUser,
        hydrated: true,
        customerCheckinFlash: checkinFlash,
      }));
    } catch (error: any) {
      const isNetworkError = !error?.response;

      if (isNetworkError && storedUser) {
        persistUser(storedUser);
        set({ user: storedUser, hydrated: true, customerCheckinFlash: null });
        return;
      }

      token.clear();
      persistUser(null);
      set({ user: null, hydrated: true, customerCheckinFlash: null });
    }
  },

  setTokensAndUser: (accessToken, refreshToken, user) => {
    const normalized = normalizeUser(user);
    token.setAccess(accessToken);
    token.setRefresh(refreshToken);
    persistUser(normalized);
    set({ user: normalized, hydrated: true, customerCheckinFlash: null });
  },

  dismissCustomerCheckinFlash: () => {
    set({ customerCheckinFlash: null });
  },

  logout: () => {
    token.clear();
    persistUser(null);
    set({ user: null, hydrated: true, customerCheckinFlash: null });
  },
}));