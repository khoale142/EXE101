import type { OfficeBranch, StoreBranch } from "../api/auth.api";

export type OfficePortalRouteConfig = {
  branch: OfficeBranch;
  path: string;
  legacyPath: string;
  label: string;
  desc: string;
  title: string;
  subtitle: string;
  allowedRoles: string[];
  forgotPasswordPath: string;
};

export type StorePortalRouteConfig = {
  branch: StoreBranch;
  path: string;
  legacyPath: string;
  label: string;
  desc: string;
  title: string;
  subtitle: string;
  allowedRoles: string[];
  helpText: string;
  forgotPasswordPath: string;
};

export const OFFICE_PORTAL_ROUTES: Record<OfficeBranch, OfficePortalRouteConfig> = {
  audit: {
    branch: "audit",
    path: "/internal/audit",
    legacyPath: "/login/office/audit",
    label: "Platform Audit",
    desc: "Dành cho auditor kiểm tra tuân thủ, chất lượng vận hành và báo cáo audit.",
    title: "Đăng nhập Platform Audit",
    subtitle: "Dành cho bộ phận kiểm tra tuân thủ, chất lượng vận hành và audit nội bộ.",
    allowedRoles: ["auditor", "admin"],
    forgotPasswordPath: "/forgot-password/office/audit",
  },
  dm: {
    branch: "dm",
    path: "/internal/business",
    legacyPath: "/login/office/dm",
    label: "Business Management",
    desc: "Dành cho business owner / area manager theo dõi vận hành nhiều cửa hàng.",
    title: "Đăng nhập Business Portal",
    subtitle: "Dành cho quản lý business theo dõi doanh thu, vận hành, tồn kho và hiệu suất cửa hàng.",
    allowedRoles: ["district_manager", "admin"],
    forgotPasswordPath: "/forgot-password/office/dm",
  },
  marketing: {
    branch: "marketing",
    path: "/internal/marketing",
    legacyPath: "/login/office/marketing",
    label: "Business Marketing",
    desc: "Dành cho marketing quản lý campaign, voucher, promotion và loyalty.",
    title: "Đăng nhập Marketing Portal",
    subtitle: "Dành cho đội marketing quản lý campaign, voucher, promotion và chăm sóc khách hàng.",
    allowedRoles: ["marketing_sale", "admin"],
    forgotPasswordPath: "/forgot-password/office/marketing",
  },
  hr: {
    branch: "hr",
    path: "/internal/hr",
    legacyPath: "/login/office/hr",
    label: "Business HR",
    desc: "Dành cho HR quản lý nhân sự, hồ sơ, ca làm và chính sách nội bộ.",
    title: "Đăng nhập HR Portal",
    subtitle: "Dành cho bộ phận nhân sự xử lý hồ sơ, ca làm, payroll và chính sách nội bộ.",
    allowedRoles: ["hr_manager", "admin"],
    forgotPasswordPath: "/forgot-password/office/hr",
  },
};

export const STORE_PORTAL_ROUTES: Record<StoreBranch, StorePortalRouteConfig> = {
  manager: {
    branch: "manager",
    path: "/internal/store-manager",
    legacyPath: "/login/store/manager",
    label: "Store Manager",
    desc: "Dành cho quản lý cửa hàng theo dõi vận hành, nhân sự, kho và báo cáo tại chi nhánh.",
    title: "Đăng nhập Store Manager Portal",
    subtitle: "Dành cho quản lý cửa hàng theo dõi vận hành, nhân sự, kho và báo cáo tại chi nhánh.",
    allowedRoles: ["store_manager"],
    helpText:
      "Nếu bạn là nhân viên hoặc trưởng ca, hãy quay lại và chọn đúng cổng đăng nhập dành cho store staff.",
    forgotPasswordPath: "/forgot-password/store/manager",
  },
  staff: {
    branch: "staff",
    path: "/internal/store-staff",
    legacyPath: "/login/store/staff",
    label: "Store Staff",
    desc: "Dành cho staff và shift leader thao tác công việc hằng ngày tại cửa hàng.",
    title: "Đăng nhập Store Staff Portal",
    subtitle: "Dành cho staff và shift leader thao tác đơn hàng, ca làm và công việc hằng ngày.",
    allowedRoles: ["staff", "shift_leader"],
    helpText:
      "Nếu bạn đang dùng tài khoản quản lý cửa hàng, hãy quay lại và chọn đúng cổng đăng nhập dành cho store manager.",
    forgotPasswordPath: "/forgot-password/store/staff",
  },
};

export const POS_PORTAL_ROUTE = {
  path: "/terminal/pos",
  legacyPath: "/login/pos",
  title: "Đăng nhập POS Terminal",
  subtitle:
    "Dành cho thiết bị POS tại quầy bán hàng. Tài khoản POS chỉ dùng để thao tác order, thanh toán, KDS và pickup.",
};

export const OFFICE_PORTAL_ROUTE_LIST = Object.values(OFFICE_PORTAL_ROUTES);
export const STORE_PORTAL_ROUTE_LIST = Object.values(STORE_PORTAL_ROUTES);

export function isOfficeBranch(value: unknown): value is OfficeBranch {
  return typeof value === "string" && value in OFFICE_PORTAL_ROUTES;
}

export function isStoreBranch(value: unknown): value is StoreBranch {
  return typeof value === "string" && value in STORE_PORTAL_ROUTES;
}

export function getOfficeInternalPath(branch: string | undefined): string | null {
  return isOfficeBranch(branch) ? OFFICE_PORTAL_ROUTES[branch].path : null;
}

export function getStoreInternalPath(branch: string | undefined): string | null {
  return isStoreBranch(branch) ? STORE_PORTAL_ROUTES[branch].path : null;
}