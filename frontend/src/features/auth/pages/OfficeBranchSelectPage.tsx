import { Link } from "react-router-dom";
import { OFFICE_PORTAL_ROUTE_LIST } from "../config/internalPortalRoutes";

export default function OfficeBranchSelectPage() {
  return (
    <div style={{ width: "100%", maxWidth: 920 }}>
      <div className="cafe-card" style={{ padding: 32 }}>
        <h1 className="cafe-title">Cổng đăng nhập office</h1>
        <p className="cafe-subtitle">
          Chọn đúng cổng nội bộ để truy cập đúng nghiệp vụ, quyền hạn và phạm vi dữ liệu.
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 16,
          }}
        >
          {OFFICE_PORTAL_ROUTE_LIST.map((branch) => (
            <Link key={branch.path} to={branch.path} className="cafe-card cafe-portal-card">
              <h3>{branch.label}</h3>
              <p className="portal-desc">{branch.desc}</p>
              <span className="portal-cta">Tiếp tục</span>
            </Link>
          ))}
        </div>

        <div style={{ marginTop: 24, textAlign: "center" }}>
          <Link to="/" className="cafe-link">
            ← Về trang chủ nền tảng
          </Link>
        </div>
      </div>
    </div>
  );
}