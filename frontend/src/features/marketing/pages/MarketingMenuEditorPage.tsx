import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { uploadReviewImage } from "../../stores/utils/uploadReviewImage";
import {
  marketingApi,
  type MarketingMenuIngredient,
  type MarketingMenuRecipeLine,
} from "../api/marketing.api";

type Category = Awaited<ReturnType<typeof marketingApi.listMenuCategories>>[number];
type ProductDetail = Awaited<ReturnType<typeof marketingApi.getMenuProductDetail>>;

type NoticeState = {
  type: "success" | "error" | "info";
  message: string;
} | null;

type VariantDraft = {
  sku: string;
  size: string;
  price: string;
  costPrice: string;
  isActive: boolean;
};

type RecipeDraft = {
  tempId: string;
  ingredientId: string;
  quantity: string;
  unitInRecipe: string;
};

function getImageUploadError(error: unknown) {
  const message = error instanceof Error ? error.message.trim() : "";
  if (!message) return "Tải ảnh thất bại. Vui lòng thử lại.";
  if (message.startsWith("Thiếu cấu hình Cloudinary")) return message;
  return `Tải ảnh thất bại: ${message}`;
}

function createTempId() {
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function formatNumber(value: number) {
  return Number(value || 0).toLocaleString("vi-VN", {
    maximumFractionDigits: 4,
  });
}

function toMoney(value: number) {
  return `${Number(value || 0).toLocaleString("vi-VN")}đ`;
}

function ingredientLabel(item: MarketingMenuIngredient) {
  const type = item.parentId ? "Ảo" : "Trực tiếp";
  return `${item.code} — ${item.name} · ${item.usageUnit || "unit"} · ${type}`;
}

function buildRecipeDraft(line: MarketingMenuRecipeLine): RecipeDraft {
  return {
    tempId: String(line.id || createTempId()),
    ingredientId: String(line.ingredientId),
    quantity: String(line.quantity ?? ""),
    unitInRecipe: line.unitInRecipe || line.ingredientUsageUnit || "",
  };
}

export default function MarketingMenuEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const productId = Number(id);
  const noticeTimerRef = useRef<number | null>(null);

  const [categories, setCategories] = useState<Category[]>([]);
  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [ingredients, setIngredients] = useState<MarketingMenuIngredient[]>([]);

  const [loading, setLoading] = useState(true);
  const [savingProduct, setSavingProduct] = useState(false);
  const [savingVariantId, setSavingVariantId] = useState<number | null>(null);
  const [loadingRecipe, setLoadingRecipe] = useState(false);
  const [savingRecipe, setSavingRecipe] = useState(false);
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

  const [variantDrafts, setVariantDrafts] = useState<Record<number, VariantDraft>>({});
  const [selectedVariantId, setSelectedVariantId] = useState<number | null>(null);
  const [recipeLines, setRecipeLines] = useState<MarketingMenuRecipeLine[]>([]);
  const [recipeDrafts, setRecipeDrafts] = useState<RecipeDraft[]>([]);

  const ingredientMap = useMemo(() => {
    const map = new Map<number, MarketingMenuIngredient>();
    for (const item of ingredients) map.set(Number(item.id), item);
    return map;
  }, [ingredients]);

  function showNotice(type: "success" | "error" | "info", message: string, duration = 2600) {
    setNotice({ type, message });

    if (noticeTimerRef.current) {
      window.clearTimeout(noticeTimerRef.current);
    }

    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, duration);
  }

  async function loadBase() {
    setLoading(true);
    setErr("");

    try {
      const [cats, detail, ingredientData] = await Promise.all([
        marketingApi.listMenuCategories(),
        marketingApi.getMenuProductDetail(productId),
        marketingApi.listMenuIngredients({
          includeVirtual: true,
          limit: 2000,
          offset: 0,
        }),
      ]);

      setCategories(cats);
      setProduct(detail);
      setIngredients(ingredientData.items || []);

      setForm({
        categoryId: detail.categoryId != null ? String(detail.categoryId) : "",
        name: detail.name || "",
        imageUrl: detail.imageUrl || "",
        isActive: detail.isActive,
        isSoldOut: Boolean((detail as any).isSoldOut),
        isNew: Boolean((detail as any).isNew),
        isBestSeller: Boolean((detail as any).isBestSeller),
      });

      const nextDrafts: Record<number, VariantDraft> = {};
      for (const item of detail.variants) {
        nextDrafts[item.id] = {
          sku: item.sku || "",
          size: item.size || "",
          price: String(item.price ?? 0),
          costPrice: String(item.costPrice ?? 0),
          isActive: item.isActive,
        };
      }

      setVariantDrafts(nextDrafts);

      if (detail.variants.length > 0) {
        setSelectedVariantId((current) => {
          if (current && detail.variants.some((item) => Number(item.id) === Number(current))) {
            return current;
          }
          return Number(detail.variants[0].id);
        });
      } else {
        setSelectedVariantId(null);
        setRecipeLines([]);
        setRecipeDrafts([]);
      }
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Không tải được dữ liệu món");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!Number.isFinite(productId) || productId <= 0) {
      setErr("ID món không hợp lệ");
      setLoading(false);
      return;
    }
    loadBase();
  }, [productId]);

  useEffect(() => {
    if (!selectedVariantId) return;

    let cancelled = false;

    async function run() {
      setLoadingRecipe(true);
      try {
        const data = await marketingApi.getMenuVariantRecipe(selectedVariantId as number);
        if (cancelled) return;
        setRecipeLines(data.lines || []);
        setRecipeDrafts((data.lines || []).map(buildRecipeDraft));
      } catch (e: any) {
        if (!cancelled) {
          setRecipeLines([]);
          setRecipeDrafts([]);
          showNotice("error", e?.response?.data?.message || "Không tải được công thức", 3200);
        }
      } finally {
        if (!cancelled) setLoadingRecipe(false);
      }
    }

    run();

    return () => {
      cancelled = true;
    };
  }, [selectedVariantId]);

  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        window.clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  async function handleUploadImage(file: File) {
    setUploadingImage(true);
    setErr("");

    try {
      const imageUrl = await uploadReviewImage(file);
      setForm((current) => ({ ...current, imageUrl }));
      showNotice("success", "Tải ảnh thành công");
    } catch (error) {
      const message = getImageUploadError(error);
      setErr(message);
      showNotice("error", message, 3200);
    } finally {
      setUploadingImage(false);
    }
  }

  async function handleSaveProduct() {
    if (!form.name.trim()) {
      showNotice("error", "Tên món không được để trống");
      return;
    }

    if (uploadingImage) {
      showNotice("info", "Ảnh đang được tải lên. Vui lòng chờ hoàn tất.");
      return;
    }

    setSavingProduct(true);

    try {
      await marketingApi.updateMenuProduct(productId, {
        categoryId: form.categoryId ? Number(form.categoryId) : null,
        name: form.name.trim(),
        imageUrl: form.imageUrl.trim() || null,
        isActive: form.isActive,
        isSoldOut: form.isSoldOut,
        isNew: form.isNew,
        isBestSeller: form.isBestSeller,
      });

      await loadBase();
      showNotice("success", "Đã lưu thông tin món");
    } catch (e: any) {
      showNotice("error", e?.response?.data?.message || "Lưu món thất bại", 3200);
    } finally {
      setSavingProduct(false);
    }
  }

  async function handleSaveVariant(variantId: number) {
    const draft = variantDrafts[variantId];
    if (!draft) return;

    const price = Number(draft.price);
    const costPrice = Number(draft.costPrice || 0);

    if (!draft.size.trim()) {
      showNotice("error", "Size không được để trống");
      return;
    }

    if (!Number.isFinite(price) || price < 0) {
      showNotice("error", "Giá variant không hợp lệ");
      return;
    }

    if (!Number.isFinite(costPrice) || costPrice < 0) {
      showNotice("error", "Giá vốn variant không hợp lệ");
      return;
    }

    setSavingVariantId(variantId);

    try {
      await marketingApi.updateMenuVariant(variantId, {
        sku: draft.sku.trim() || null,
        size: draft.size.trim(),
        price,
        costPrice,
        isActive: draft.isActive,
      });

      await loadBase();
      showNotice("success", "Đã lưu variant");
    } catch (e: any) {
      showNotice("error", e?.response?.data?.message || "Lưu variant thất bại", 3200);
    } finally {
      setSavingVariantId(null);
    }
  }

  async function handleToggleVariant(variantId: number, currentActive: boolean) {
    setSavingVariantId(variantId);

    try {
      await marketingApi.toggleMenuVariantActive(variantId, !currentActive);
      await loadBase();
      showNotice("success", !currentActive ? "Đã mở bán lại variant" : "Đã tạm ngưng variant");
    } catch (e: any) {
      showNotice("error", e?.response?.data?.message || "Đổi trạng thái variant thất bại", 3200);
    } finally {
      setSavingVariantId(null);
    }
  }

  function addRecipeLine() {
    setRecipeDrafts((current) => [
      ...current,
      {
        tempId: createTempId(),
        ingredientId: "",
        quantity: "",
        unitInRecipe: "",
      },
    ]);
  }

  function updateRecipeDraft(
    tempId: string,
    patch: Partial<{ ingredientId: string; quantity: string; unitInRecipe: string }>,
  ) {
    setRecipeDrafts((current) =>
      current.map((line) => {
        if (line.tempId !== tempId) return line;

        const next = { ...line, ...patch };

        if (patch.ingredientId !== undefined) {
          const ingredient = ingredients.find((x) => Number(x.id) === Number(patch.ingredientId));
          next.unitInRecipe = ingredient?.usageUnit || "";
        }

        return next;
      }),
    );
  }

  function removeRecipeLine(tempId: string) {
    setRecipeDrafts((current) => current.filter((line) => line.tempId !== tempId));
  }

  async function handleSaveRecipe() {
    if (!selectedVariantId) {
      showNotice("error", "Chưa chọn variant");
      return;
    }

    const lines: Array<{
      ingredientId: number;
      quantity: number;
      unitInRecipe: string | null;
    }> = [];

    for (let index = 0; index < recipeDrafts.length; index += 1) {
      const line = recipeDrafts[index];
      const ingredientId = Number(line.ingredientId);
      const quantity = Number(line.quantity);
      const ingredient = ingredients.find((item) => Number(item.id) === ingredientId);

      if (!Number.isFinite(ingredientId) || ingredientId <= 0) {
        showNotice("error", `Dòng ${index + 1}: chưa chọn nguyên liệu`, 3200);
        return;
      }

      if (!ingredient) {
        showNotice("error", `Dòng ${index + 1}: nguyên liệu không tồn tại`, 3200);
        return;
      }

      if (!Number.isFinite(quantity) || quantity <= 0) {
        showNotice("error", `Dòng ${index + 1}: số lượng phải lớn hơn 0`, 3200);
        return;
      }

      const unit = String(line.unitInRecipe || ingredient.usageUnit || "").trim();
      const expectedUnit = String(ingredient.usageUnit || "").trim();

      if (unit !== expectedUnit) {
        showNotice("error", `Dòng ${index + 1}: sai đơn vị của ${ingredient.name}`, 3600);
        return;
      }

      lines.push({
        ingredientId,
        quantity,
        unitInRecipe: unit || null,
      });
    }

    const seen = new Set<number>();
    for (const line of lines) {
      if (seen.has(line.ingredientId)) {
        showNotice("error", "Không được chọn trùng nguyên liệu trong cùng công thức", 3200);
        return;
      }
      seen.add(line.ingredientId);
    }

    setSavingRecipe(true);

    try {
      const data = await marketingApi.replaceMenuVariantRecipe(selectedVariantId, { lines });
      setRecipeLines(data.lines || []);
      setRecipeDrafts((data.lines || []).map(buildRecipeDraft));
      await loadBase();
      showNotice("success", "Đã lưu công thức");
    } catch (e: any) {
      showNotice("error", e?.response?.data?.message || "Lưu công thức thất bại", 3600);
    } finally {
      setSavingRecipe(false);
    }
  }

  if (loading) return <div style={panelStyle}>Đang tải dữ liệu món...</div>;
  if (err) return <div style={{ ...panelStyle, color: "#b91c1c" }}>{err}</div>;
  if (!product) return <div style={panelStyle}>Không có dữ liệu món.</div>;

  return (
    <div style={pageStyle}>
      {notice ? (
        <div
          style={{
            ...toastStyle,
            ...(notice.type === "success"
              ? toastSuccessStyle
              : notice.type === "error"
                ? toastErrorStyle
                : toastInfoStyle),
          }}
        >
          <div style={{ fontWeight: 700, marginBottom: 4 }}>
            {notice.type === "success"
              ? "Thành công"
              : notice.type === "error"
                ? "Có lỗi xảy ra"
                : "Thông báo"}
          </div>
          <div>{notice.message}</div>
        </div>
      ) : null}

      <div style={headerStyle}>
        <div>
          <Link to="/office/marketing/menu" style={backLinkStyle}>
            ← Về danh sách menu
          </Link>
          <div style={{ marginTop: 8, color: "#6b7280" }}>Product #{product.id}</div>
          <h1 style={{ margin: "8px 0 0" }}>{product.name}</h1>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button
            type="button"
            style={secondaryButtonStyle}
            onClick={() => navigate("/office/marketing/menu")}
          >
            Quay lại
          </button>
          <button
            type="button"
            style={primaryButtonStyle}
            onClick={handleSaveProduct}
            disabled={savingProduct || uploadingImage}
          >
            {savingProduct ? "Đang lưu..." : "Lưu món"}
          </button>
        </div>
      </div>

      <section style={cardStyle}>
        <h2 style={sectionTitleStyle}>Thông tin món</h2>

        <div style={gridStyle}>
          <label style={fieldStyle}>
            <span style={fieldLabelStyle}>Category</span>
            <select
              value={form.categoryId}
              onChange={(event) =>
                setForm((current) => ({ ...current, categoryId: event.target.value }))
              }
              style={inputStyle}
            >
              <option value="">—</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>

          <label style={fieldStyle}>
            <span style={fieldLabelStyle}>Tên món</span>
            <input
              value={form.name}
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
              style={inputStyle}
            />
          </label>

          <div style={{ ...fieldStyle, gridColumn: "1 / -1" }}>
            <span style={fieldLabelStyle}>Ảnh món</span>

            <div style={{ display: "flex", gap: 14, alignItems: "flex-start", flexWrap: "wrap" }}>
              {form.imageUrl ? (
                <img src={form.imageUrl} alt={form.name || "Ảnh món"} style={productImageStyle} />
              ) : (
                <div style={imagePlaceholderStyle}>Chưa có ảnh</div>
              )}

              <div style={{ display: "grid", gap: 8 }}>
                <label style={uploadButtonStyle}>
                  {uploadingImage ? "Đang tải ảnh..." : "Chọn ảnh"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (event) => {
                      const file = event.target.files?.[0];
                      if (!file) return;
                      await handleUploadImage(file);
                      event.target.value = "";
                    }}
                    style={{ display: "none" }}
                  />
                </label>

                <div style={hintTextStyle}>Ảnh sẽ upload lên Cloudinary rồi lưu URL vào product.</div>

                {form.imageUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      setForm((current) => ({ ...current, imageUrl: "" }));
                      showNotice("info", "Đã bỏ ảnh khỏi form. Nhớ bấm Lưu món để áp dụng.");
                    }}
                    style={secondaryButtonStyle}
                  >
                    Bỏ ảnh
                  </button>
                ) : null}
              </div>
            </div>
          </div>

          <label style={checkFieldStyle}>
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) =>
                setForm((current) => ({ ...current, isActive: event.target.checked }))
              }
            />
            <span>Đang bán</span>
          </label>

          <label style={checkFieldStyle}>
            <input
              type="checkbox"
              checked={form.isSoldOut}
              onChange={(event) =>
                setForm((current) => ({ ...current, isSoldOut: event.target.checked }))
              }
            />
            <span>Tạm hết hàng</span>
          </label>

          <label style={checkFieldStyle}>
            <input
              type="checkbox"
              checked={form.isNew}
              onChange={(event) =>
                setForm((current) => ({ ...current, isNew: event.target.checked }))
              }
            />
            <span>Món mới</span>
          </label>

          <label style={checkFieldStyle}>
            <input
              type="checkbox"
              checked={form.isBestSeller}
              onChange={(event) =>
                setForm((current) => ({ ...current, isBestSeller: event.target.checked }))
              }
            />
            <span>Best seller</span>
          </label>
        </div>
      </section>

      <section style={cardStyle}>
        <h2 style={sectionTitleStyle}>Variant hiện có</h2>

        <div style={tableWrapStyle}>
          <table style={tableStyle}>
            <thead>
              <tr>
                <th style={thStyle}>ID</th>
                <th style={thStyle}>SKU</th>
                <th style={thStyle}>Size</th>
                <th style={thStyle}>Giá bán</th>
                <th style={thStyle}>Giá vốn</th>
                <th style={thStyle}>Recipe</th>
                <th style={thStyle}>Đang bán</th>
                <th style={thStyle}>Action</th>
              </tr>
            </thead>
            <tbody>
              {product.variants.map((item) => {
                const draft = variantDrafts[item.id] || {
                  sku: item.sku || "",
                  size: item.size,
                  price: String(item.price),
                  costPrice: String(item.costPrice || 0),
                  isActive: item.isActive,
                };

                return (
                  <tr key={item.id}>
                    <td style={tdStyle}>{item.id}</td>
                    <td style={tdStyle}>
                      <input
                        value={draft.sku}
                        onChange={(event) =>
                          setVariantDrafts((current) => ({
                            ...current,
                            [item.id]: { ...draft, sku: event.target.value },
                          }))
                        }
                        style={inputStyle}
                      />
                    </td>
                    <td style={tdStyle}>
                      <input
                        value={draft.size}
                        onChange={(event) =>
                          setVariantDrafts((current) => ({
                            ...current,
                            [item.id]: { ...draft, size: event.target.value },
                          }))
                        }
                        style={inputStyle}
                      />
                    </td>
                    <td style={tdStyle}>
                      <input
                        value={draft.price}
                        onChange={(event) =>
                          setVariantDrafts((current) => ({
                            ...current,
                            [item.id]: { ...draft, price: event.target.value },
                          }))
                        }
                        style={inputStyle}
                      />
                    </td>
                    <td style={tdStyle}>
                      <input
                        value={draft.costPrice}
                        onChange={(event) =>
                          setVariantDrafts((current) => ({
                            ...current,
                            [item.id]: { ...draft, costPrice: event.target.value },
                          }))
                        }
                        style={inputStyle}
                      />
                    </td>
                    <td style={tdStyle}>
                      <button
                        type="button"
                        style={selectedVariantId === item.id ? primaryButtonStyle : secondaryButtonStyle}
                        onClick={() => setSelectedVariantId(item.id)}
                      >
                        Công thức
                        {item.recipeLineCount != null ? ` (${item.recipeLineCount})` : ""}
                      </button>
                    </td>
                    <td style={tdStyle}>
                      <label style={checkFieldStyle}>
                        <input
                          type="checkbox"
                          checked={draft.isActive}
                          onChange={(event) =>
                            setVariantDrafts((current) => ({
                              ...current,
                              [item.id]: { ...draft, isActive: event.target.checked },
                            }))
                          }
                        />
                        <span>{draft.isActive ? "On" : "Off"}</span>
                      </label>
                    </td>
                    <td style={tdStyle}>
                      <div style={actionWrapStyle}>
                        <button
                          type="button"
                          style={primaryButtonStyle}
                          onClick={() => handleSaveVariant(item.id)}
                          disabled={savingVariantId === item.id}
                        >
                          {savingVariantId === item.id ? "Đang lưu..." : "Lưu"}
                        </button>
                        <button
                          type="button"
                          style={secondaryButtonStyle}
                          onClick={() => handleToggleVariant(item.id, item.isActive)}
                          disabled={savingVariantId === item.id}
                        >
                          {item.isActive ? "Tạm ngưng" : "Mở bán"}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}

              {product.variants.length === 0 ? (
                <tr>
                  <td style={tdStyle} colSpan={8}>
                    Món này chưa có variant nào.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section style={cardStyle}>
        <div style={sectionHeaderStyle}>
          <div>
            <h2 style={sectionTitleStyle}>Recipe Builder</h2>
            <p style={hintTextStyle}>
              Công thức chỉ chọn nguyên liệu đã có trong Ingredient Catalog. Nếu thiếu nguyên liệu,
              hãy tạo ở trang Ingredient Catalog trước.
            </p>
          </div>

          <Link to="/office/marketing/ingredients" style={secondaryLinkStyle}>
            Mở Ingredient Catalog
          </Link>
        </div>

        {product.variants.length > 0 ? (
          <label style={fieldStyle}>
            <span style={fieldLabelStyle}>Chọn variant / size</span>
            <select
              value={selectedVariantId || ""}
              onChange={(event) => setSelectedVariantId(Number(event.target.value))}
              style={inputStyle}
            >
              {product.variants.map((item) => (
                <option key={item.id} value={item.id}>
                  #{item.id} · {product.name} · {item.size} · {toMoney(item.price)}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div style={infoBoxStyle}>Món này chưa có variant nên chưa thể tạo công thức.</div>
        )}

        {loadingRecipe ? <div style={panelStyle}>Đang tải công thức...</div> : null}

        {!loadingRecipe && selectedVariantId ? (
          <>
            <div style={{ display: "grid", gap: 10, marginTop: 14 }}>
              {recipeDrafts.map((line, index) => {
                const ingredient = ingredientMap.get(Number(line.ingredientId));
                const quantity = Number(line.quantity || 0);
                const isVirtual = Boolean(ingredient?.parentId);
                const finalQty =
                  ingredient && isVirtual
                    ? quantity * Number(ingredient.processingRatio || 1)
                    : quantity;

                return (
                  <div key={line.tempId} style={recipeLineStyle}>
                    <div style={recipeIndexStyle}>{index + 1}</div>

                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Nguyên liệu</span>
                      <select
                        value={line.ingredientId}
                        onChange={(event) =>
                          updateRecipeDraft(line.tempId, { ingredientId: event.target.value })
                        }
                        style={inputStyle}
                      >
                        <option value="">Chọn nguyên liệu</option>
                        {ingredients.map((item) => (
                          <option key={item.id} value={item.id}>
                            {ingredientLabel(item)}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Số lượng</span>
                      <input
                        value={line.quantity}
                        onChange={(event) =>
                          updateRecipeDraft(line.tempId, { quantity: event.target.value })
                        }
                        style={inputStyle}
                      />
                    </label>

                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Đơn vị</span>
                      <input value={line.unitInRecipe} readOnly style={readOnlyInputStyle} />
                    </label>

                    <div style={deductPreviewStyle}>
                      {ingredient ? (
                        isVirtual ? (
                          <>
                            <strong>Trừ kho thật</strong>
                            <div>
                              {formatNumber(finalQty)} {ingredient.parentCode}
                            </div>
                            <div style={hintTextStyle}>
                              {quantity || 0} {ingredient.usageUnit} × {ingredient.processingRatio}
                            </div>
                          </>
                        ) : (
                          <>
                            <strong>Trừ trực tiếp</strong>
                            <div>
                              {formatNumber(finalQty)} {ingredient.code}
                            </div>
                          </>
                        )
                      ) : (
                        <div style={hintTextStyle}>Chưa chọn nguyên liệu</div>
                      )}
                    </div>

                    <button
                      type="button"
                      style={dangerButtonStyle}
                      onClick={() => removeRecipeLine(line.tempId)}
                    >
                      Xóa
                    </button>
                  </div>
                );
              })}

              {recipeDrafts.length === 0 ? (
                <div style={infoBoxStyle}>
                  Variant này chưa có công thức. Bấm “Thêm dòng công thức” để bắt đầu.
                </div>
              ) : null}
            </div>

            <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 14 }}>
              <button type="button" style={secondaryButtonStyle} onClick={addRecipeLine}>
                Thêm dòng công thức
              </button>
              <button
                type="button"
                style={primaryButtonStyle}
                onClick={handleSaveRecipe}
                disabled={savingRecipe}
              >
                {savingRecipe ? "Đang lưu..." : "Lưu công thức"}
              </button>
            </div>

            {recipeLines.length > 0 ? (
              <div style={{ marginTop: 16 }}>
                <h3 style={{ marginBottom: 8 }}>Công thức hiện tại</h3>
                <div style={{ display: "grid", gap: 8 }}>
                  {recipeLines.map((line) => (
                    <div key={line.id} style={currentRecipeLineStyle}>
                      <div>
                        <strong>{line.ingredientCode}</strong> — {line.ingredientName}
                        <div style={hintTextStyle}>
                          {formatNumber(line.quantity)} {line.unitInRecipe || line.ingredientUsageUnit}
                          {line.parentId
                            ? ` → trừ ${formatNumber(line.finalDeductQuantityPerItem)} ${line.finalDeductIngredientCode}`
                            : ""}
                        </div>
                      </div>
                      {line.parentId ? (
                        <span style={orangeBadgeStyle}>Ảo</span>
                      ) : (
                        <span style={greenBadgeStyle}>Trực tiếp</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        ) : null}
      </section>
    </div>
  );
}

const pageStyle: React.CSSProperties = { display: "grid", gap: 16 };

const headerStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 16,
  flexWrap: "wrap",
};

const cardStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #d9dce1",
  borderRadius: 18,
  padding: 18,
};

const sectionTitleStyle: React.CSSProperties = {
  marginTop: 0,
  marginBottom: 6,
};

const sectionHeaderStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "flex-start",
  gap: 12,
  flexWrap: "wrap",
};

const gridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
  gap: 14,
};

const fieldStyle: React.CSSProperties = {
  display: "grid",
  gap: 6,
};

const fieldLabelStyle: React.CSSProperties = {
  fontWeight: 700,
  color: "#374151",
};

const inputStyle: React.CSSProperties = {
  border: "1px solid #d9dce1",
  borderRadius: 12,
  padding: "10px 12px",
  width: "100%",
  boxSizing: "border-box",
};

const readOnlyInputStyle: React.CSSProperties = {
  ...inputStyle,
  background: "#f8fafc",
  color: "#6b7280",
};

const panelStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #d9dce1",
  borderRadius: 18,
  padding: 18,
};

const backLinkStyle: React.CSSProperties = {
  textDecoration: "none",
  color: "#6b7280",
  fontWeight: 700,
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

const secondaryLinkStyle: React.CSSProperties = {
  textDecoration: "none",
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
  background: "#fef2f2",
  color: "#b91c1c",
  borderRadius: 10,
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 700,
  height: "fit-content",
};

const checkFieldStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
};

const tableWrapStyle: React.CSSProperties = { overflowX: "auto" };
const tableStyle: React.CSSProperties = { width: "100%", borderCollapse: "collapse" };

const thStyle: React.CSSProperties = {
  textAlign: "left",
  padding: 12,
  borderBottom: "1px solid #e5e7eb",
  fontSize: 13,
  whiteSpace: "nowrap",
};

const tdStyle: React.CSSProperties = {
  padding: 12,
  borderBottom: "1px solid #f1f5f9",
  verticalAlign: "top",
};

const actionWrapStyle: React.CSSProperties = {
  display: "flex",
  gap: 8,
  flexWrap: "wrap",
};

const hintTextStyle: React.CSSProperties = {
  color: "#6b7280",
  fontSize: 12,
  lineHeight: 1.45,
};

const productImageStyle: React.CSSProperties = {
  width: 120,
  height: 120,
  objectFit: "cover",
  borderRadius: 14,
  border: "1px solid #d9dce1",
};

const imagePlaceholderStyle: React.CSSProperties = {
  width: 120,
  height: 120,
  borderRadius: 14,
  border: "1px dashed #cbd5e1",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  color: "#6b7280",
  fontSize: 12,
};

const uploadButtonStyle: React.CSSProperties = {
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  border: "1px solid #d9dce1",
  borderRadius: 10,
  background: "#fff",
  color: "#374151",
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 700,
  width: "fit-content",
};

const infoBoxStyle: React.CSSProperties = {
  border: "1px solid #bfdbfe",
  background: "#eff6ff",
  color: "#1d4ed8",
  borderRadius: 12,
  padding: 12,
};

const recipeLineStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns:
    "36px minmax(240px, 1.4fr) minmax(100px, 0.5fr) minmax(90px, 0.4fr) minmax(150px, 0.8fr) auto",
  gap: 10,
  alignItems: "end",
  border: "1px solid #e5e7eb",
  borderRadius: 14,
  padding: 12,
};

const recipeIndexStyle: React.CSSProperties = {
  width: 30,
  height: 30,
  borderRadius: 999,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  background: "#eef2ff",
  color: "#3730a3",
  fontWeight: 900,
  alignSelf: "center",
};

const deductPreviewStyle: React.CSSProperties = {
  border: "1px solid #e5e7eb",
  borderRadius: 12,
  padding: "9px 10px",
  background: "#fff",
  minHeight: 42,
};

const currentRecipeLineStyle: React.CSSProperties = {
  border: "1px solid #eef2f7",
  borderRadius: 12,
  padding: 12,
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  alignItems: "center",
};

const greenBadgeStyle: React.CSSProperties = {
  display: "inline-flex",
  borderRadius: 999,
  padding: "4px 8px",
  background: "#ecfdf5",
  color: "#166534",
  fontWeight: 800,
  fontSize: 12,
};

const orangeBadgeStyle: React.CSSProperties = {
  display: "inline-flex",
  borderRadius: 999,
  padding: "4px 8px",
  background: "#fff7ed",
  color: "#c2410c",
  fontWeight: 800,
  fontSize: 12,
};

const toastStyle: React.CSSProperties = {
  position: "fixed",
  top: 20,
  right: 20,
  zIndex: 9999,
  minWidth: 280,
  maxWidth: 420,
  borderRadius: 14,
  padding: "14px 16px",
  boxShadow: "0 14px 34px rgba(15, 23, 42, 0.16)",
  border: "1px solid transparent",
  fontSize: 14,
};

const toastSuccessStyle: React.CSSProperties = {
  background: "#ecfdf5",
  borderColor: "#86efac",
  color: "#166534",
};

const toastErrorStyle: React.CSSProperties = {
  background: "#fef2f2",
  borderColor: "#fca5a5",
  color: "#b91c1c",
};

const toastInfoStyle: React.CSSProperties = {
  background: "#eff6ff",
  borderColor: "#93c5fd",
  color: "#1d4ed8",
};
