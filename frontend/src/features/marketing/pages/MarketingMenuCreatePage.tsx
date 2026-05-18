import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { uploadReviewImage } from "../../stores/utils/uploadReviewImage";
import { marketingApi } from "../api/marketing.api";

type Category = Awaited<ReturnType<typeof marketingApi.listMenuCategories>>[number];

type NoticeState = {
  type: "success" | "error" | "info";
  message: string;
} | null;

type VariantDraft = {
  tempId: string;
  sku: string;
  size: string;
  price: string;
  costPrice: string;
  isActive: boolean;
};

function createTempId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function createEmptyVariant(size = "M"): VariantDraft {
  return {
    tempId: createTempId(),
    sku: "",
    size,
    price: "",
    costPrice: "0",
    isActive: true,
  };
}

function getImageUploadError(error: unknown) {
  const message = error instanceof Error ? error.message.trim() : "";
  if (!message) return "Tải ảnh thất bại. Vui lòng thử lại.";
  if (message.startsWith("Thiếu cấu hình Cloudinary")) return message;
  return `Tải ảnh thất bại: ${message}`;
}

function parseNonNegative(value: string, fieldName: string) {
  const raw = value.trim();
  if (!raw) throw new Error(`${fieldName} không được để trống`);

  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) {
    throw new Error(`${fieldName} không hợp lệ`);
  }

  return n;
}

export default function MarketingMenuCreatePage() {
  const navigate = useNavigate();
  const noticeTimerRef = useRef<number | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [err, setErr] = useState("");
  const [notice, setNotice] = useState<NoticeState>(null);

  const [form, setForm] = useState({
    categoryId: "",
    name: "",
    imageUrl: "",
    isActive: true,
    isSoldOut: false,
    isNew: false,
    isBestSeller: false,
  });

  const [variants, setVariants] = useState<VariantDraft[]>([
    createEmptyVariant("M"),
  ]);

  const activeVariantCount = useMemo(
    () => variants.filter((item) => item.isActive).length,
    [variants],
  );

  function showNotice(
    type: "success" | "error" | "info",
    message: string,
    duration = 2600,
  ) {
    setNotice({ type, message });

    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }

    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, duration);
  }

  async function loadCategories() {
    setLoading(true);
    setErr("");

    try {
      const data = await marketingApi.listMenuCategories();
      setCategories(data || []);
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Không tải được danh sách category");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadCategories();

    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    };
  }, []);

  async function handleUploadImage(file?: File | null) {
    if (!file) return;
    setUploadingImage(true);
    setErr("");

    try {
      const imageUrl = await uploadReviewImage(file);
      setForm((current) => ({ ...current, imageUrl }));
      showNotice("success", "Đã tải ảnh món lên");
    } catch (error) {
      setErr(getImageUploadError(error));
    } finally {
      setUploadingImage(false);
    }
  }

  function updateVariant(tempId: string, patch: Partial<VariantDraft>) {
    setVariants((current) =>
      current.map((item) =>
        item.tempId === tempId ? { ...item, ...patch } : item,
      ),
    );
  }

  function addVariant() {
    const nextSize = variants.length === 0 ? "M" : "";
    setVariants((current) => [...current, createEmptyVariant(nextSize)]);
  }

  function removeVariant(tempId: string) {
    setVariants((current) => current.filter((item) => item.tempId !== tempId));
  }

  function buildPayload() {
    const name = form.name.trim();
    if (!name) throw new Error("Tên món không được để trống");

    if (!variants.length) {
      throw new Error("Cần ít nhất 1 variant để món có thể bán trên POS");
    }

    const seenSizes = new Set<string>();
    const seenSkus = new Set<string>();

    const cleanVariants = variants.map((item, index) => {
      const rowNo = index + 1;
      const size = item.size.trim();
      if (!size) throw new Error(`Variant #${rowNo}: size không được để trống`);

      const normalizedSize = size.toLowerCase();
      if (seenSizes.has(normalizedSize)) {
        throw new Error(`Variant #${rowNo}: size bị trùng`);
      }
      seenSizes.add(normalizedSize);

      const sku = item.sku.trim();
      if (sku) {
        const normalizedSku = sku.toUpperCase();
        if (seenSkus.has(normalizedSku)) {
          throw new Error(`Variant #${rowNo}: SKU bị trùng`);
        }
        seenSkus.add(normalizedSku);
      }

      return {
        sku: sku || null,
        size,
        price: parseNonNegative(item.price, `Variant #${rowNo}: giá bán`),
        costPrice: item.costPrice.trim()
          ? parseNonNegative(item.costPrice, `Variant #${rowNo}: giá vốn`)
          : 0,
        isActive: item.isActive,
      };
    });

    return {
      categoryId: form.categoryId ? Number(form.categoryId) : null,
      name,
      imageUrl: form.imageUrl.trim() || null,
      isActive: form.isActive,
      isSoldOut: form.isSoldOut,
      isNew: form.isNew,
      isBestSeller: form.isBestSeller,
      variants: cleanVariants,
    };
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setErr("");

    try {
      const payload = buildPayload();
      setSaving(true);
      const created = await marketingApi.createMenuProduct(payload);
      showNotice("success", "Đã tạo món mới");
      navigate(`/office/marketing/menu/${created.id}/edit`, { replace: true });
    } catch (e: any) {
      setErr(
        e?.response?.data?.message ||
          e?.message ||
          "Tạo món thất bại. Vui lòng kiểm tra lại dữ liệu.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={pageStyle}>
      <section style={heroStyle}>
        <div>
          <div style={breadcrumbStyle}>
            <Link to="/office/marketing/menu" style={breadcrumbLinkStyle}>
              Quản lý menu
            </Link>
            <span>/</span>
            <span>Thêm món mới</span>
          </div>
          <h1 style={{ marginTop: 8, marginBottom: 8 }}>Thêm món vào menu</h1>
          <p style={heroTextStyle}>
            Tạo món và variant ban đầu cho business hiện tại. Công thức sẽ được
            cấu hình tiếp trong Recipe Builder sau khi món được tạo.
          </p>
          <div style={subtleTextStyle}>
            {variants.length} variant · {activeVariantCount} đang bán
          </div>
        </div>

        <Link to="/office/marketing/menu" style={secondaryLinkStyle}>
          Quay lại menu
        </Link>
      </section>

      {notice ? (
        <div
          style={{
            ...noticeStyle,
            borderColor: notice.type === "error" ? "#fecaca" : "#bbf7d0",
            color: notice.type === "error" ? "#991b1b" : "#166534",
            background: notice.type === "error" ? "#fef2f2" : "#f0fdf4",
          }}
        >
          {notice.message}
        </div>
      ) : null}

      {err ? <div style={errorStyle}>{err}</div> : null}
      {loading ? <div style={panelStyle}>Đang tải category...</div> : null}

      {!loading ? (
        <form style={formGridStyle} onSubmit={handleSubmit}>
          <section style={cardStyle}>
            <div style={sectionHeaderStyle}>
              <div>
                <h2 style={sectionTitleStyle}>Thông tin món</h2>
                <p style={sectionDescriptionStyle}>
                  Các thông tin này sẽ xuất hiện ở menu marketing/POS nếu món
                  đang bán.
                </p>
              </div>
            </div>

            <div style={fieldGridStyle}>
              <label style={fieldStyle}>
                <span style={fieldLabelStyle}>Category</span>
                <select
                  value={form.categoryId}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      categoryId: event.target.value,
                    }))
                  }
                  style={inputStyle}
                >
                  <option value="">Không chọn category</option>
                  {categories.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </label>

              <label style={fieldStyle}>
                <span style={fieldLabelStyle}>Tên món *</span>
                <input
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, name: event.target.value }))
                  }
                  placeholder="Ví dụ: Trà ôlong sữa"
                  style={inputStyle}
                />
              </label>
            </div>

            <div style={{ ...fieldStyle, marginTop: 14 }}>
              <span style={fieldLabelStyle}>Ảnh món</span>
              <div style={imageRowStyle}>
                {form.imageUrl ? (
                  <img src={form.imageUrl} alt={form.name || "Ảnh món"} style={imagePreviewStyle} />
                ) : (
                  <div style={imagePlaceholderStyle}>Chưa có ảnh</div>
                )}
                <div style={{ display: "grid", gap: 8, flex: 1 }}>
                  <input
                    value={form.imageUrl}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        imageUrl: event.target.value,
                      }))
                    }
                    placeholder="Dán URL ảnh hoặc upload file"
                    style={inputStyle}
                  />
                  <label style={uploadButtonStyle}>
                    {uploadingImage ? "Đang upload..." : "Upload ảnh"}
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: "none" }}
                      disabled={uploadingImage}
                      onChange={(event) => handleUploadImage(event.target.files?.[0])}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div style={toggleGridStyle}>
              <label style={toggleStyle}>
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, isActive: event.target.checked }))
                  }
                />
                Đang bán
              </label>
              <label style={toggleStyle}>
                <input
                  type="checkbox"
                  checked={form.isSoldOut}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, isSoldOut: event.target.checked }))
                  }
                />
                Tạm hết món
              </label>
              <label style={toggleStyle}>
                <input
                  type="checkbox"
                  checked={form.isNew}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, isNew: event.target.checked }))
                  }
                />
                Món mới
              </label>
              <label style={toggleStyle}>
                <input
                  type="checkbox"
                  checked={form.isBestSeller}
                  onChange={(event) =>
                    setForm((current) => ({ ...current, isBestSeller: event.target.checked }))
                  }
                />
                Best seller
              </label>
            </div>
          </section>

          <section style={cardStyle}>
            <div style={sectionHeaderStyle}>
              <div>
                <h2 style={sectionTitleStyle}>Variant ban đầu</h2>
                <p style={sectionDescriptionStyle}>
                  Tạo ít nhất một variant để món có thể bán trên POS. Công thức
                  sẽ thêm ở trang edit sau khi tạo món.
                </p>
              </div>
              <button type="button" style={secondaryButtonStyle} onClick={addVariant}>
                + Thêm variant
              </button>
            </div>

            <div style={{ display: "grid", gap: 12 }}>
              {variants.map((item, index) => (
                <div key={item.tempId} style={variantCardStyle}>
                  <div style={variantHeaderStyle}>
                    <strong>Variant #{index + 1}</strong>
                    <button
                      type="button"
                      style={dangerButtonStyle}
                      onClick={() => removeVariant(item.tempId)}
                      disabled={variants.length <= 1}
                      title={variants.length <= 1 ? "Cần ít nhất 1 variant" : undefined}
                    >
                      Xóa
                    </button>
                  </div>

                  <div style={variantGridStyle}>
                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Size *</span>
                      <input
                        value={item.size}
                        onChange={(event) =>
                          updateVariant(item.tempId, { size: event.target.value })
                        }
                        placeholder="S / M / L / Default"
                        style={inputStyle}
                      />
                    </label>

                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>SKU</span>
                      <input
                        value={item.sku}
                        onChange={(event) =>
                          updateVariant(item.tempId, { sku: event.target.value })
                        }
                        placeholder="Tự đặt nếu cần"
                        style={inputStyle}
                      />
                    </label>

                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Giá bán *</span>
                      <input
                        value={item.price}
                        onChange={(event) =>
                          updateVariant(item.tempId, { price: event.target.value })
                        }
                        inputMode="decimal"
                        placeholder="35000"
                        style={inputStyle}
                      />
                    </label>

                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Giá vốn</span>
                      <input
                        value={item.costPrice}
                        onChange={(event) =>
                          updateVariant(item.tempId, { costPrice: event.target.value })
                        }
                        inputMode="decimal"
                        placeholder="0"
                        style={inputStyle}
                      />
                    </label>
                  </div>

                  <label style={{ ...toggleStyle, marginTop: 12 }}>
                    <input
                      type="checkbox"
                      checked={item.isActive}
                      onChange={(event) =>
                        updateVariant(item.tempId, { isActive: event.target.checked })
                      }
                    />
                    Variant đang bán
                  </label>
                </div>
              ))}
            </div>
          </section>

          <section style={footerBarStyle}>
            <div style={subtleTextStyle}>
              Sau khi tạo thành công, hệ thống sẽ chuyển sang trang sửa món để
              mày thêm công thức cho từng variant.
            </div>
            <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
              <Link to="/office/marketing/menu" style={secondaryLinkStyle}>
                Hủy
              </Link>
              <button type="submit" style={primaryButtonStyle} disabled={saving || uploadingImage}>
                {saving ? "Đang tạo..." : "Tạo món"}
              </button>
            </div>
          </section>
        </form>
      ) : null}
    </div>
  );
}

const pageStyle: React.CSSProperties = { display: "grid", gap: 16 };
const heroStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #d9dce1",
  borderRadius: 18,
  padding: 22,
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 16,
  flexWrap: "wrap",
};
const heroTextStyle: React.CSSProperties = {
  color: "#6b7280",
  margin: 0,
  maxWidth: 720,
};
const subtleTextStyle: React.CSSProperties = {
  color: "#6b7280",
  marginTop: 8,
  fontSize: 13,
};
const breadcrumbStyle: React.CSSProperties = {
  display: "flex",
  gap: 8,
  alignItems: "center",
  color: "#6b7280",
  fontSize: 13,
};
const breadcrumbLinkStyle: React.CSSProperties = {
  color: "#2f5c4f",
  textDecoration: "none",
  fontWeight: 700,
};
const panelStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #d9dce1",
  borderRadius: 18,
  padding: 18,
};
const errorStyle: React.CSSProperties = {
  border: "1px solid #fecaca",
  background: "#fef2f2",
  color: "#991b1b",
  borderRadius: 14,
  padding: 14,
};
const noticeStyle: React.CSSProperties = {
  border: "1px solid #bbf7d0",
  background: "#f0fdf4",
  borderRadius: 14,
  padding: 14,
  fontWeight: 700,
};
const formGridStyle: React.CSSProperties = { display: "grid", gap: 16 };
const cardStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #d9dce1",
  borderRadius: 18,
  padding: 18,
};
const sectionHeaderStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 12,
  flexWrap: "wrap",
  marginBottom: 14,
};
const sectionTitleStyle: React.CSSProperties = { margin: 0, fontSize: 20 };
const sectionDescriptionStyle: React.CSSProperties = {
  color: "#6b7280",
  margin: "6px 0 0",
};
const fieldGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 12,
};
const fieldStyle: React.CSSProperties = { display: "grid", gap: 6 };
const fieldLabelStyle: React.CSSProperties = {
  fontWeight: 700,
  color: "#374151",
};
const inputStyle: React.CSSProperties = {
  border: "1px solid #d9dce1",
  borderRadius: 12,
  padding: "10px 12px",
  minWidth: 0,
};
const imageRowStyle: React.CSSProperties = {
  display: "flex",
  gap: 12,
  alignItems: "stretch",
  flexWrap: "wrap",
};
const imagePreviewStyle: React.CSSProperties = {
  width: 110,
  height: 110,
  objectFit: "cover",
  borderRadius: 14,
  border: "1px solid #e5e7eb",
};
const imagePlaceholderStyle: React.CSSProperties = {
  width: 110,
  height: 110,
  borderRadius: 14,
  border: "1px dashed #cbd5e1",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "#6b7280",
  fontSize: 13,
};
const uploadButtonStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  border: "1px solid #d9dce1",
  background: "#fff",
  color: "#374151",
  borderRadius: 10,
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 700,
  width: "fit-content",
};
const toggleGridStyle: React.CSSProperties = {
  display: "flex",
  gap: 12,
  flexWrap: "wrap",
  marginTop: 16,
};
const toggleStyle: React.CSSProperties = {
  display: "inline-flex",
  gap: 8,
  alignItems: "center",
  color: "#374151",
  fontWeight: 700,
};
const variantCardStyle: React.CSSProperties = {
  border: "1px solid #e5e7eb",
  borderRadius: 16,
  padding: 14,
  background: "#f8fafc",
};
const variantHeaderStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 10,
  marginBottom: 12,
};
const variantGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
  gap: 12,
};
const footerBarStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #d9dce1",
  borderRadius: 18,
  padding: 18,
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  gap: 12,
  flexWrap: "wrap",
};
const primaryButtonStyle: React.CSSProperties = {
  border: "1px solid #2f5c4f",
  background: "#2f5c4f",
  color: "#fff",
  borderRadius: 10,
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 700,
};
const secondaryButtonStyle: React.CSSProperties = {
  border: "1px solid #d9dce1",
  background: "#fff",
  color: "#374151",
  borderRadius: 10,
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 700,
};
const dangerButtonStyle: React.CSSProperties = {
  border: "1px solid #fecaca",
  background: "#fff",
  color: "#991b1b",
  borderRadius: 10,
  padding: "8px 10px",
  cursor: "pointer",
  fontWeight: 700,
};
const secondaryLinkStyle: React.CSSProperties = {
  textDecoration: "none",
  border: "1px solid #d9dce1",
  background: "#fff",
  color: "#374151",
  borderRadius: 10,
  padding: "10px 14px",
  fontWeight: 700,
};
