import { useState } from "react";
import { useNavigate, Link, useSearchParams } from "react-router-dom";
import { authApi } from "../api/auth.api";
import { useAuthStore } from "../../../app/store/auth.store";
import { ensureCustomerCartForUser } from "../../member-orders/store/onlineCart.store";
import {
  rememberCustomerEntry,
  resolveCustomerReturnTo,
} from "../../platform/lib/miniAppSession";

export default function CustomerLoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setTokensAndUser = useAuthStore((s) => s.setTokensAndUser);

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");

  const returnTo = resolveCustomerReturnTo(
    searchParams.get("returnTo"),
    "/customer",
  );

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr("");

    try {
      const data = await authApi.customerLogin(identifier, password);

      const user = {
        id: data.customer?.id,
        sub: String(data.customer?.id),
        fullName: data.customer?.fullName,
        portal: "CUSTOMER" as const,
        roles: ["customer"],
      };

      setTokensAndUser(data.accessToken, data.refreshToken, user);
      ensureCustomerCartForUser(user.sub);

      rememberCustomerEntry({
        businessCode: "KOHI",
        entryPath: returnTo,
      });

      if (data.requiresEmailSetup || data.mustChangePassword) {
        navigate("/customer/complete-account", { replace: true });
      } else {
        navigate(returnTo, { replace: true });
      }
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Đăng nhập thất bại");
    }
  };

  return (
    <div className="cafe-page">
      <div className="cafe-card" style={{ padding: 32 }}>
        <div style={{ marginBottom: 22 }}>
          <p
            style={{
              margin: "0 0 8px",
              fontSize: 12,
              fontWeight: 800,
              letterSpacing: 1,
              textTransform: "uppercase",
              color: "#3f5a40",
            }}
          >
            Customer Account
          </p>

          <h1 className="cafe-title" style={{ marginBottom: 10 }}>
            Đăng nhập khách hàng
          </h1>

          <p className="cafe-subtitle" style={{ margin: 0 }}>
            Đặt món, lưu voucher, tích điểm và theo dõi đơn hàng tại các thương hiệu
            F&B trên nền tảng.
          </p>
        </div>

        <p className="cafe-subtitle">
          <Link
            to="/menu"
            className="cafe-link"
            onClick={() =>
              rememberCustomerEntry({
                businessCode: "KOHI",
                entryPath: "/menu",
              })
            }
          >
            Xem menu Kōhī Coffee
          </Link>{" "}
          — không cần đăng nhập
        </p>

        <form onSubmit={handleLogin} className="cafe-form">
          <div>
            <label className="cafe-label">
              Email hoặc số điện thoại <span className="required">*</span>
            </label>
            <input
              className="cafe-input"
              type="text"
              name="username"
              autoComplete="username"
              placeholder="example@email.com hoặc 0901234567"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              style={{ width: "100%", boxSizing: "border-box" }}
            />
          </div>

          <div>
            <label className="cafe-label">
              Mật khẩu <span className="required">*</span>
            </label>
            <input
              className="cafe-input"
              type="password"
              name="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              style={{ width: "100%", boxSizing: "border-box" }}
            />
          </div>

          <button
            type="submit"
            className="cafe-btn-primary"
            style={{ width: "100%" }}
          >
            Đăng nhập
          </button>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              marginTop: 8,
            }}
          >
            <Link
              to="/register/customer"
              className="cafe-link"
              style={{ textAlign: "center" }}
            >
              Tạo tài khoản khách hàng mới
            </Link>
            <Link
              to="/forgot-password/customer"
              className="cafe-link"
              style={{ textAlign: "center" }}
            >
              Quên mật khẩu?
            </Link>
          </div>

          {err && (
            <p className="cafe-error" style={{ marginTop: 8 }}>
              {err}
            </p>
          )}
        </form>
      </div>
    </div>
  );
}