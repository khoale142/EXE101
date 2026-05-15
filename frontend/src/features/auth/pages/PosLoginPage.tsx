import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { authApi } from "../api/auth.api";
import { portalToBasePath, useAuthStore } from "../../../app/store/auth.store";
import InternalPortalLoginCard from "../components/InternalPortalLoginCard";
import { POS_PORTAL_ROUTE } from "../config/internalPortalRoutes";

export default function PosLoginPage() {
  const navigate = useNavigate();
  const setTokensAndUser = useAuthStore((s) => s.setTokensAndUser);

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");

    try {
      const data = await authApi.loginPos(username, password);

      const storeId = Number(data.user?.storeId);
      const normalizedStoreId = Number.isFinite(storeId) && storeId > 0 ? storeId : undefined;
      const normalizedStoreName =
        typeof data.user?.storeName === "string" && data.user.storeName.trim()
          ? data.user.storeName.trim()
          : normalizedStoreId
            ? `Store #${normalizedStoreId}`
            : undefined;

      const user = {
        id: data.user?.id,
        sub: String(data.user?.id),
        username: data.user?.username,
        fullName: data.user?.fullName,
        portal: data.user?.portal,
        roles: data.user?.roles,
        storeId: normalizedStoreId,
        storeName: normalizedStoreName,
        storeIds: data.user?.storeIds ?? (normalizedStoreId ? [normalizedStoreId] : undefined),
        stores:
          data.user?.stores ??
          (normalizedStoreId
            ? [
              {
                id: normalizedStoreId,
                name: normalizedStoreName || `Store #${normalizedStoreId}`,
              },
            ]
            : undefined),
        businessIds: data.user?.businessIds,
        currentBusinessId: data.user?.currentBusinessId,
        currentBusinessName: data.user?.currentBusinessName,
        businesses: data.user?.businesses,
      } as const;

      setTokensAndUser(data.accessToken, data.refreshToken, user);
      navigate(portalToBasePath("POS", user.roles), { replace: true });
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Đăng nhập POS thất bại");
    }
  };

  return (
    <InternalPortalLoginCard
      title={POS_PORTAL_ROUTE.title}
      subtitle={POS_PORTAL_ROUTE.subtitle}
      username={username}
      password={password}
      error={err}
      usernamePlaceholder="Nhập username POS"
      submitLabel="Đăng nhập POS"
      onUsernameChange={setUsername}
      onPasswordChange={setPassword}
      onSubmit={onSubmit}
      footer={
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
          <Link to="/" className="cafe-link" style={{ textAlign: "center" }}>
            ← Về trang chủ nền tảng
          </Link>

          <p className="cafe-subtitle" style={{ margin: 0, textAlign: "center", fontSize: "0.9rem" }}>
            Nếu quên thông tin đăng nhập, vui lòng liên hệ quản lý cửa hàng hoặc bộ phận vận hành.
          </p>
        </div>
      }
    />
  );
}