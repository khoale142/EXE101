import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { marketingApi } from "../api/marketing.api";

type MenuProductsResponse = Awaited<ReturnType<typeof marketingApi.listMenuProducts>>;
type ContentListResponse = Awaited<ReturnType<typeof marketingApi.adminListMarketingContents>>;
type Offer = Awaited<ReturnType<typeof marketingApi.getOffers>>[number];
type ComboRulesResponse = Awaited<ReturnType<typeof marketingApi.listComboRules>>;
type Complaint = Awaited<ReturnType<typeof marketingApi.getComplaints>>[number];

type DashboardState = {
  menu: MenuProductsResponse | null;
  contents: ContentListResponse | null;
  offers: Offer[];
  combos: ComboRulesResponse | null;
  complaints: Complaint[];
};

function formatNumber(value: number) {
  return Number(value || 0).toLocaleString("vi-VN");
}

function formatDateTime(value?: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

function getStatusLabel(status?: string | null) {
  switch (status) {
    case "published":
      return "Đã xuất bản";
    case "draft":
      return "Nháp";
    case "scheduled":
      return "Đã lên lịch";
    case "archived":
      return "Lưu trữ";
    case "active":
      return "Đang chạy";
    case "inactive":
      return "Tạm tắt";
    case "expired":
      return "Hết hạn";
    default:
      return status || "—";
  }
}

async function safeLoad<T>(loader: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await loader();
  } catch {
    return fallback;
  }
}

export default function MarketingDashboardPage() {
  const [data, setData] = useState<DashboardState>({
    menu: null,
    contents: null,
    offers: [],
    combos: null,
    complaints: [],
  });
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  async function load() {
    setLoading(true);
    setErr("");

    try {
      const [menu, contents, offers, combos, complaints] = await Promise.all([
        safeLoad(
          () =>
            marketingApi.listMenuProducts({
              limit: 1000,
              offset: 0,
            }),
          null,
        ),
        safeLoad(
          () =>
            marketingApi.adminListMarketingContents({
              page: 1,
              limit: 6,
              sortBy: "updatedAt",
              sortDirection: "desc",
            }),
          null,
        ),
        safeLoad(() => marketingApi.getOffers(), []),
        safeLoad(
          () =>
            marketingApi.listComboRules({
              limit: 500,
              offset: 0,
            }),
          null,
        ),
        safeLoad(() => marketingApi.getComplaints(), []),
      ]);

      setData({
        menu,
        contents,
        offers,
        combos,
        complaints,
      });
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Không tải được dashboard marketing");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const menuItems = data.menu?.items || [];
  const contentItems = data.contents?.items || [];
  const comboItems = data.combos?.items || [];

  const stats = useMemo(() => {
    const totalProducts = data.menu?.pagination?.total ?? menuItems.length;
    const activeProducts = menuItems.filter((x) => x.isActive).length;
    const soldOutProducts = menuItems.filter((x) => x.isSoldOut).length;

    const totalContents = data.contents?.pagination?.total ?? contentItems.length;
    const publishedContents = contentItems.filter((x: any) => x.status === "published").length;

    const activeOffers = data.offers.filter((x) => x.status === "active").length;
    const scheduledOffers = data.offers.filter((x) => x.status === "scheduled").length;

    const activeCombos = comboItems.filter((x) => x.isActive).length;

    const openTickets = data.complaints.filter((x: any) =>
      ["open", "in_progress", "resolved"].includes(String(x.status || "")),
    ).length;

    return {
      totalProducts,
      activeProducts,
      soldOutProducts,
      totalContents,
      publishedContents,
      totalOffers: data.offers.length,
      activeOffers,
      scheduledOffers,
      totalCombos: data.combos?.pagination?.total ?? comboItems.length,
      activeCombos,
      totalTickets: data.complaints.length,
      openTickets,
    };
  }, [data, menuItems, contentItems, comboItems]);

  const recentContents = contentItems.slice(0, 5);
  const activeOffers = data.offers.filter((x) => x.status === "active").slice(0, 5);
  const latestComplaints = data.complaints.slice(0, 5);

  return (
    <div style={pageStyle}>
      <section style={heroStyle}>
        <div>
          <div style={eyebrowStyle}>Business Marketing Portal</div>
          <h1 style={heroTitleStyle}>Dashboard marketing</h1>
          <p style={heroTextStyle}>
            Theo dõi nhanh menu, nội dung, promotion, voucher, combo và chăm sóc khách hàng trong
            cùng một màn hình.
          </p>
        </div>

        <div style={heroActionsStyle}>
          <button type="button" style={secondaryButtonStyle} onClick={load} disabled={loading}>
            {loading ? "Đang tải..." : "Làm mới"}
          </button>
          <Link to="/office/marketing/menu" style={primaryLinkStyle}>
            Quản lý menu
          </Link>
        </div>
      </section>

      {err ? <div style={{ ...panelStyle, color: "#b91c1c" }}>{err}</div> : null}
      {loading ? <div style={panelStyle}>Đang tải dữ liệu dashboard...</div> : null}

      {!loading ? (
        <>
          <section style={statsGridStyle}>
            <StatCard
              title="Menu"
              value={stats.totalProducts}
              caption={`${formatNumber(stats.activeProducts)} đang bán · ${formatNumber(
                stats.soldOutProducts,
              )} tạm hết`}
              to="/office/marketing/menu"
            />
            <StatCard
              title="Nội dung"
              value={stats.totalContents}
              caption={`${formatNumber(stats.publishedContents)} bài đang xuất bản`}
              to="/office/marketing/contents"
            />
            <StatCard
              title="Ưu đãi"
              value={stats.totalOffers}
              caption={`${formatNumber(stats.activeOffers)} active · ${formatNumber(
                stats.scheduledOffers,
              )} scheduled`}
              to="/office/marketing/promotions"
            />
            <StatCard
              title="Combo"
              value={stats.totalCombos}
              caption={`${formatNumber(stats.activeCombos)} combo đang bật`}
              to="/office/marketing/combos"
            />
            <StatCard
              title="CSKH"
              value={stats.totalTickets}
              caption={`${formatNumber(stats.openTickets)} ticket cần theo dõi`}
              to="/office/marketing/complaints"
            />
          </section>

          <section style={quickGridStyle}>
            <QuickAction
              title="Xây menu & công thức"
              desc="Thêm nguyên liệu, tạo món, variant và recipe theo business."
              to="/office/marketing/menu"
            />
            <QuickAction
              title="Tạo bài marketing"
              desc="Viết bài news, promotion, voucher, món mới hoặc thông báo."
              to="/office/marketing/contents/new"
            />
            <QuickAction
              title="Tạo promotion"
              desc="Quản lý campaign giảm giá, tặng món, combo ưu đãi."
              to="/office/marketing/promotions"
            />
            <QuickAction
              title="Xử lý ticket"
              desc="Theo dõi phản hồi, khiếu nại và chăm sóc khách hàng."
              to="/office/marketing/complaints"
            />
          </section>

          <section style={threeColGridStyle}>
            <DashboardPanel
              title="Nội dung mới cập nhật"
              actionLabel="Xem tất cả"
              to="/office/marketing/contents"
            >
              {recentContents.length ? (
                recentContents.map((item: any) => (
                  <div key={item.id} style={listItemStyle}>
                    <div>
                      <div style={itemTitleStyle}>{item.title}</div>
                      <div style={mutedTextStyle}>
                        {getStatusLabel(item.status)} · {formatDateTime(item.updatedAt || item.createdAt)}
                      </div>
                    </div>
                    <Link to={`/office/marketing/contents/${item.id}/edit`} style={smallLinkStyle}>
                      Sửa
                    </Link>
                  </div>
                ))
              ) : (
                <EmptyText text="Chưa có nội dung gần đây." />
              )}
            </DashboardPanel>

            <DashboardPanel
              title="Ưu đãi đang chạy"
              actionLabel="Quản lý ưu đãi"
              to="/office/marketing/promotions"
            >
              {activeOffers.length ? (
                activeOffers.map((item) => (
                  <div key={`${item.kind}-${item.id}`} style={listItemStyle}>
                    <div>
                      <div style={itemTitleStyle}>{item.name}</div>
                      <div style={mutedTextStyle}>
                        {item.kind === "PROMOTION" ? "Promotion" : "Voucher reward"} ·{" "}
                        {getStatusLabel(item.status)}
                      </div>
                    </div>
                    <span style={badgeStyle}>Active</span>
                  </div>
                ))
              ) : (
                <EmptyText text="Chưa có ưu đãi active." />
              )}
            </DashboardPanel>

            <DashboardPanel
              title="Ticket cần theo dõi"
              actionLabel="Mở CSKH"
              to="/office/marketing/complaints"
            >
              {latestComplaints.length ? (
                latestComplaints.map((item: any) => (
                  <div key={item.id} style={listItemStyle}>
                    <div>
                      <div style={itemTitleStyle}>
                        #{item.id} · {item.subject || item.title || "Ticket khách hàng"}
                      </div>
                      <div style={mutedTextStyle}>
                        {getStatusLabel(item.status)} · {formatDateTime(item.created_at || item.createdAt)}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <EmptyText text="Chưa có ticket mới." />
              )}
            </DashboardPanel>
          </section>
        </>
      ) : null}
    </div>
  );
}

function StatCard(props: {
  title: string;
  value: number;
  caption: string;
  to: string;
}) {
  return (
    <Link to={props.to} style={statCardStyle}>
      <div style={statLabelStyle}>{props.title}</div>
      <div style={statValueStyle}>{formatNumber(props.value)}</div>
      <div style={mutedTextStyle}>{props.caption}</div>
    </Link>
  );
}

function QuickAction(props: { title: string; desc: string; to: string }) {
  return (
    <Link to={props.to} style={quickActionStyle}>
      <div style={quickTitleStyle}>{props.title}</div>
      <div style={mutedTextStyle}>{props.desc}</div>
      <div style={quickCtaStyle}>Đi tới →</div>
    </Link>
  );
}

function DashboardPanel(props: {
  title: string;
  actionLabel: string;
  to: string;
  children: React.ReactNode;
}) {
  return (
    <section style={panelStyle}>
      <div style={panelHeaderStyle}>
        <h2 style={panelTitleStyle}>{props.title}</h2>
        <Link to={props.to} style={smallLinkStyle}>
          {props.actionLabel}
        </Link>
      </div>
      <div style={{ display: "grid", gap: 10 }}>{props.children}</div>
    </section>
  );
}

function EmptyText(props: { text: string }) {
  return <div style={{ ...mutedTextStyle, padding: "12px 0" }}>{props.text}</div>;
}

const pageStyle: React.CSSProperties = { display: "grid", gap: 16 };

const heroStyle: React.CSSProperties = {
  background: "linear-gradient(135deg, #17382f, #2f5c4f)",
  borderRadius: 22,
  padding: 24,
  color: "#fff",
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 18,
  flexWrap: "wrap",
};

const eyebrowStyle: React.CSSProperties = {
  fontSize: 13,
  opacity: 0.82,
  fontWeight: 800,
  letterSpacing: 0.4,
  textTransform: "uppercase",
};

const heroTitleStyle: React.CSSProperties = {
  margin: "8px 0 10px",
  fontSize: 32,
  lineHeight: 1.15,
};

const heroTextStyle: React.CSSProperties = {
  margin: 0,
  maxWidth: 760,
  color: "rgba(255,255,255,0.86)",
};

const heroActionsStyle: React.CSSProperties = {
  display: "flex",
  gap: 10,
  flexWrap: "wrap",
};

const statsGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
  gap: 14,
};

const statCardStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #d9dce1",
  borderRadius: 18,
  padding: 18,
  textDecoration: "none",
  color: "#111827",
  display: "grid",
  gap: 8,
};

const statLabelStyle: React.CSSProperties = {
  color: "#6b7280",
  fontWeight: 800,
  fontSize: 13,
};

const statValueStyle: React.CSSProperties = {
  fontSize: 30,
  fontWeight: 900,
  color: "#2f5c4f",
};

const quickGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 14,
};

const quickActionStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #d9dce1",
  borderRadius: 18,
  padding: 18,
  textDecoration: "none",
  color: "#111827",
  display: "grid",
  gap: 8,
};

const quickTitleStyle: React.CSSProperties = {
  fontSize: 16,
  fontWeight: 900,
};

const quickCtaStyle: React.CSSProperties = {
  color: "#2f5c4f",
  fontWeight: 900,
  marginTop: 4,
};

const threeColGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
  gap: 14,
};

const panelStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #d9dce1",
  borderRadius: 18,
  padding: 18,
};

const panelHeaderStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  marginBottom: 12,
};

const panelTitleStyle: React.CSSProperties = {
  margin: 0,
  fontSize: 18,
};

const listItemStyle: React.CSSProperties = {
  border: "1px solid #eef2f7",
  borderRadius: 14,
  padding: 12,
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  alignItems: "center",
};

const itemTitleStyle: React.CSSProperties = {
  fontWeight: 800,
  color: "#111827",
};

const mutedTextStyle: React.CSSProperties = {
  color: "#6b7280",
  fontSize: 13,
  lineHeight: 1.45,
};

const smallLinkStyle: React.CSSProperties = {
  textDecoration: "none",
  color: "#2f5c4f",
  fontWeight: 900,
  fontSize: 13,
};

const badgeStyle: React.CSSProperties = {
  borderRadius: 999,
  padding: "4px 8px",
  background: "#ecfdf5",
  color: "#166534",
  fontSize: 12,
  fontWeight: 900,
};

const primaryLinkStyle: React.CSSProperties = {
  textDecoration: "none",
  border: "1px solid rgba(255,255,255,0.35)",
  background: "#fff",
  color: "#17382f",
  borderRadius: 12,
  padding: "10px 14px",
  fontWeight: 900,
};

const secondaryButtonStyle: React.CSSProperties = {
  border: "1px solid rgba(255,255,255,0.35)",
  background: "rgba(255,255,255,0.12)",
  color: "#fff",
  borderRadius: 12,
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 900,
};