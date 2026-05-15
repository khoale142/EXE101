import { Link } from "react-router-dom";
import CafeHeader from "../../../shared/components/CafeHeader";
import CafeFooter from "../../../shared/components/CafeFooter";
import { rememberCustomerEntry } from "../lib/miniAppSession";

const BRANDS = [
  {
    code: "KOHI",
    name: "Kōhī Coffee",
    category: "Coffee & Bakery",
    description:
      "Thương hiệu demo đầu tiên trên nền tảng, hỗ trợ đặt món, tích điểm, voucher và nhận thông báo đơn hàng.",
    storeCount: 4,
    entryPath: "/menu",
  },
] as const;

export default function PlatformLandingPage() {
  return (
    <div
      className="cafe-theme"
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        background:
          "linear-gradient(180deg, #fffaf0 0%, #f7f0e4 45%, #f1f5f0 100%)",
      }}
    >
      <CafeHeader />

      <section
        style={{
          padding: "72px 24px 48px",
          textAlign: "center",
          maxWidth: 980,
          margin: "0 auto",
          width: "100%",
        }}
      >
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 8,
            padding: "8px 14px",
            borderRadius: 999,
            background: "rgba(63, 90, 64, 0.1)",
            color: "#3f5a40",
            fontSize: 13,
            fontWeight: 700,
            marginBottom: 20,
          }}
        >
          Multi-brand F&B Platform
        </div>

        <h1
          className="cafe-hero-title"
          style={{
            marginBottom: 18,
            color: "#2f3e2f",
          }}
        >
          Nền tảng đặt món và vận hành chuỗi F&B đa thương hiệu
        </h1>

        <p
          className="cafe-hero-subtitle"
          style={{
            maxWidth: 760,
            margin: "0 auto",
            color: "#6a604f",
          }}
        >
          Khách hàng có thể khám phá thương hiệu, đặt món, lưu voucher và tích điểm.
          Doanh nghiệp vận hành POS, KDS, nhân sự, tồn kho, marketing, audit và báo cáo
          trong cùng một hệ thống.
        </p>

        <div
          style={{
            display: "flex",
            justifyContent: "center",
            gap: 12,
            flexWrap: "wrap",
            marginTop: 30,
          }}
        >
          <a
            href="#brands"
            className="cafe-btn-primary"
            style={{ textDecoration: "none", padding: "14px 28px" }}
          >
            Khám phá thương hiệu
          </a>

          <Link
            to="/login/customer?returnTo=/customer"
            className="cafe-btn-secondary"
            style={{ textDecoration: "none", padding: "14px 28px" }}
          >
            Đăng nhập khách hàng
          </Link>
        </div>
      </section>

      <main
        id="brands"
        style={{
          flex: 1,
          padding: "24px 24px 64px",
          maxWidth: 1040,
          margin: "0 auto",
          width: "100%",
        }}
      >
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <h2
            style={{
              margin: 0,
              color: "#2f3e2f",
              fontSize: "clamp(1.7rem, 3vw, 2.4rem)",
            }}
          >
            Thương hiệu đang có trên nền tảng
          </h2>
          <p
            style={{
              margin: "10px auto 0",
              maxWidth: 640,
              color: "var(--cafe-text-muted)",
            }}
          >
            Hiện tại Kōhī Coffee là business đầu tiên. Sau này có thể mở rộng thêm
            nhiều thương hiệu F&B khác mà không đổi lại flow khách hàng.
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: 20,
          }}
        >
          {BRANDS.map((brand) => (
            <Link
              key={brand.code}
              to={brand.entryPath}
              className="cafe-card"
              style={{
                padding: 24,
                textDecoration: "none",
                color: "inherit",
                display: "flex",
                flexDirection: "column",
                gap: 12,
                minHeight: 220,
              }}
              onClick={() =>
                rememberCustomerEntry({
                  businessCode: brand.code,
                  entryPath: brand.entryPath,
                })
              }
            >
              <div
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 18,
                  background: "#e3eadb",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#3f5a40",
                  fontWeight: 900,
                  fontSize: 18,
                }}
              >
                {brand.code}
              </div>

              <div>
                <h3 style={{ margin: "0 0 6px", color: "#2f3e2f" }}>
                  {brand.name}
                </h3>
                <p
                  style={{
                    margin: 0,
                    fontSize: 13,
                    color: "var(--cafe-text-muted)",
                    fontWeight: 700,
                  }}
                >
                  {brand.category} • {brand.storeCount} chi nhánh
                </p>
              </div>

              <p style={{ margin: 0, color: "#6a604f", lineHeight: 1.6 }}>
                {brand.description}
              </p>

              <span
                className="portal-cta"
                style={{ marginTop: "auto", color: "#3f5a40" }}
              >
                Vào thương hiệu
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                >
                  <path d="M5 12h14M12 5l7 7-7 7" />
                </svg>
              </span>
            </Link>
          ))}
        </div>

        <section
          style={{
            marginTop: 40,
            padding: 24,
            borderRadius: 24,
            background: "rgba(255, 255, 255, 0.65)",
            border: "1px solid rgba(221, 209, 188, 0.8)",
          }}
        >
          <h3 style={{ margin: "0 0 10px", color: "#2f3e2f" }}>
            Dành cho đội vận hành
          </h3>
          <p style={{ margin: 0, color: "#6a604f", lineHeight: 1.7 }}>
            Cổng nội bộ không hiển thị ở trang khách hàng. Nhân sự văn phòng,
            cửa hàng và máy POS truy cập bằng đường dẫn riêng đã được cấp.
          </p>
        </section>
      </main>

      <CafeFooter />
    </div>
  );
}