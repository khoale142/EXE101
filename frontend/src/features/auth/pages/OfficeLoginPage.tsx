import { useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { authApi, type OfficeBranch } from "../api/auth.api";
import InternalPortalLoginCard from "../components/InternalPortalLoginCard";
import { officeRoleToBasePath, useAuthStore } from "../../../app/store/auth.store";
import {
  isOfficeBranch,
  OFFICE_PORTAL_ROUTES,
} from "../config/internalPortalRoutes";

type OfficeLoginPageProps = {
  fixedBranch?: OfficeBranch;
};

export default function OfficeLoginPage({ fixedBranch }: OfficeLoginPageProps) {
  const { branch: branchParam } = useParams<{ branch?: string }>();
  const navigate = useNavigate();
  const setTokensAndUser = useAuthStore((s) => s.setTokensAndUser);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  const selectedBranch = fixedBranch ?? branchParam;
  const validBranch = isOfficeBranch(selectedBranch) ? selectedBranch : null;

  if (!validBranch) {
    return <Navigate to="/login/office" replace />;
  }

  const meta = OFFICE_PORTAL_ROUTES[validBranch];

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");

    try {
      const data = await authApi.loginOffice(username, password, validBranch);

      const user = {
        id: data.user?.id,
        sub: String(data.user?.id),
        username: data.user?.username,
        fullName: data.user?.fullName,
        portal: data.user?.portal,
        roles: data.user?.roles,
        storeIds: data.user?.storeIds,
        storeId: data.user?.storeId,
        storeName: data.user?.storeName,
        stores: data.user?.stores,
        businessIds: data.user?.businessIds,
        currentBusinessId: data.user?.currentBusinessId,
        currentBusinessName: data.user?.currentBusinessName,
        businesses: data.user?.businesses,
      } as const;

      const roles = user.roles || [];
      const hasAllowedRole = roles.some((role) => meta.allowedRoles.includes(role));

      if (!hasAllowedRole) {
        setErr("Tài khoản không thuộc cổng office này");
        return;
      }

      setTokensAndUser(data.accessToken, data.refreshToken, user);

      const nextPath =
        validBranch === "marketing" ? "/office/marketing" : officeRoleToBasePath(roles);

      navigate(nextPath, { replace: true });
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Đăng nhập office thất bại");
    }
  };

  return (
    <InternalPortalLoginCard
      title={meta.title}
      subtitle={meta.subtitle}
      username={username}
      password={password}
      error={err}
      usernamePlaceholder="Nhập username nội bộ"
      submitLabel="Đăng nhập"
      onUsernameChange={setUsername}
      onPasswordChange={setPassword}
      onSubmit={onSubmit}
      footer={
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
          <Link to={meta.forgotPasswordPath} className="cafe-link" style={{ textAlign: "center" }}>
            Quên mật khẩu?
          </Link>

          <Link to="/login/office" className="cafe-link" style={{ textAlign: "center" }}>
            ← Đổi cổng office
          </Link>

          <p className="cafe-subtitle" style={{ margin: 0, textAlign: "center", fontSize: "0.9rem" }}>
            Nếu đăng nhập sai cổng nội bộ, hệ thống sẽ từ chối tài khoản ngay cả khi mật khẩu đúng.
          </p>
        </div>
      }
    />
  );
}