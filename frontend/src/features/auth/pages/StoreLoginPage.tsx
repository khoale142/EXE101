import { useState } from "react";
import { Link, Navigate, useNavigate, useParams } from "react-router-dom";
import { authApi, type StoreBranch } from "../api/auth.api";
import InternalPortalLoginCard from "../components/InternalPortalLoginCard";
import { storeRoleToBasePath, useAuthStore } from "../../../app/store/auth.store";
import {
  isStoreBranch,
  STORE_PORTAL_ROUTES,
} from "../config/internalPortalRoutes";

type StoreLoginPageProps = {
  fixedBranch?: StoreBranch;
};

export default function StoreLoginPage({ fixedBranch }: StoreLoginPageProps) {
  const { branch: branchParam } = useParams<{ branch?: string }>();
  const navigate = useNavigate();
  const setTokensAndUser = useAuthStore((s) => s.setTokensAndUser);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  const selectedBranch = fixedBranch ?? branchParam;
  const validBranch = isStoreBranch(selectedBranch) ? selectedBranch : null;

  if (!validBranch) {
    return <Navigate to="/login/store" replace />;
  }

  const meta = STORE_PORTAL_ROUTES[validBranch];

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");

    try {
      const data = await authApi.loginStore(username, password, validBranch);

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
        setErr("Tài khoản không thuộc cổng store này");
        return;
      }

      setTokensAndUser(data.accessToken, data.refreshToken, user);
      navigate(storeRoleToBasePath(roles), { replace: true });
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Đăng nhập store thất bại");
    }
  };

  return (
    <InternalPortalLoginCard
      title={meta.title}
      subtitle={meta.subtitle}
      username={username}
      password={password}
      error={err}
      usernamePlaceholder="Nhập username cửa hàng"
      submitLabel="Đăng nhập"
      onUsernameChange={setUsername}
      onPasswordChange={setPassword}
      onSubmit={onSubmit}
      footer={
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
          <Link to={meta.forgotPasswordPath} className="cafe-link" style={{ textAlign: "center" }}>
            Quên mật khẩu?
          </Link>

          <Link to="/login/store" className="cafe-link" style={{ textAlign: "center" }}>
            ← Đổi cổng store
          </Link>

          <p className="cafe-subtitle" style={{ margin: 0, textAlign: "center", fontSize: "0.9rem" }}>
            {meta.helpText}
          </p>
        </div>
      }
    />
  );
}