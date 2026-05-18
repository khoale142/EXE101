import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  marketingApi,
  type MarketingMenuIngredient,
} from "../api/marketing.api";

type IngredientMode = "DIRECT" | "VIRTUAL";

type IngredientFamily =
  | "COFFEE"
  | "TEA"
  | "MILK"
  | "SUGAR"
  | "BAKERY"
  | "TOPPING"
  | "PACKAGING"
  | "CONSUMABLE"
  | "OTHER";

type IngredientForm = {
  mode: IngredientMode;
  name: string;
  family: IngredientFamily;
  customFamilyCode: string;

  directKind: "RAW" | "DIRECT";
  createVirtualFromRaw: boolean;
  virtualName: string;
  virtualUsageUnit: string;

  category: string;
  storageUnit: string;
  usageUnit: string;
  conversionRatio: string;
  costPerStorageUnit: string;
  countSheetType: string;
  toleranceBuffer: string;

  parentIngredientId: string;
  parentInputQty: string;
  virtualOutputQty: string;
};

const FAMILY_OPTIONS: Array<{ value: IngredientFamily; label: string }> = [
  { value: "COFFEE", label: "Coffee / cà phê" },
  { value: "TEA", label: "Tea / trà" },
  { value: "MILK", label: "Milk / sữa" },
  { value: "SUGAR", label: "Sugar / đường" },
  { value: "BAKERY", label: "Bakery / bánh" },
  { value: "TOPPING", label: "Topping" },
  { value: "PACKAGING", label: "Packaging / bao bì, ly" },
  { value: "CONSUMABLE", label: "Consumable / vật tư" },
  { value: "OTHER", label: "Khác" },
];

const COUNT_SHEET_OPTIONS = [
  { value: "ingredient_liquid", label: "Nguyên liệu lỏng" },
  { value: "ingredient_dry", label: "Nguyên liệu khô" },
  { value: "bakery", label: "Bánh / bakery" },
  { value: "consumable", label: "Vật tư tiêu hao" },
  { value: "merchandise", label: "Hàng bán kèm" },
];

const EMPTY_FORM: IngredientForm = {
  mode: "DIRECT",
  name: "",
  family: "TEA",
  customFamilyCode: "",

  directKind: "RAW",
  createVirtualFromRaw: true,
  virtualName: "",
  virtualUsageUnit: "ml",

  category: "RAW",
  storageUnit: "kg",
  usageUnit: "gr",
  conversionRatio: "1000",
  costPerStorageUnit: "",
  countSheetType: "ingredient_dry",
  toleranceBuffer: "0",

  parentIngredientId: "",
  parentInputQty: "",
  virtualOutputQty: "",
};

function stripVietnamese(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D");
}

function toCodeSegment(value: string) {
  return stripVietnamese(value)
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");
}

function getFamilyCode(form: IngredientForm) {
  if (form.family === "OTHER") {
    return toCodeSegment(form.customFamilyCode || "OTHER") || "OTHER";
  }

  return form.family;
}

function generateIngredientCode(form: IngredientForm) {
  const nameCode = toCodeSegment(form.name || "NGUYEN_LIEU");
  const familyCode = getFamilyCode(form);

  if (form.mode === "VIRTUAL") {
    return ["PREP", familyCode, nameCode].filter(Boolean).join("_");
  }

  if (form.directKind === "RAW") {
    return ["RAW", familyCode, nameCode].filter(Boolean).join("_");
  }

  return [familyCode, nameCode].filter(Boolean).join("_");
}

function generateVirtualCodeFromRaw(form: IngredientForm) {
  const familyCode = getFamilyCode(form);
  const nameCode = toCodeSegment(form.virtualName || `COT_${form.name}` || "SO_CHE");

  return ["PREP", familyCode, nameCode].filter(Boolean).join("_");
}

function suggestCountSheetType(family: IngredientFamily, usageUnit: string) {
  const unit = usageUnit.trim().toLowerCase();

  if (family === "BAKERY") return "bakery";
  if (family === "PACKAGING" || family === "CONSUMABLE") return "consumable";
  if (unit === "ml" || unit === "l" || unit === "lit" || unit === "liter") {
    return "ingredient_liquid";
  }

  return "ingredient_dry";
}

function suggestVirtualUsageUnit(family: IngredientFamily, directUsageUnit: string) {
  if (family === "COFFEE" || family === "TEA" || family === "SUGAR") return "ml";
  if (family === "MILK") return "ml";
  if (family === "TOPPING") return "gr";
  return directUsageUnit || "unit";
}

function suggestCategory(
  mode: IngredientMode,
  family: IngredientFamily,
  directKind: "RAW" | "DIRECT",
) {
  if (mode === "VIRTUAL") return "PREP";
  if (directKind === "RAW") return "RAW";
  if (family === "PACKAGING") return "PACKAGING";
  if (family === "CONSUMABLE") return "CONSUMABLE";
  if (family === "BAKERY") return "BAKERY";

  return family;
}

function formatNumber(value: number) {
  return Number(value || 0).toLocaleString("vi-VN", {
    maximumFractionDigits: 4,
  });
}

export default function MarketingIngredientsPage() {
  const [items, setItems] = useState<MarketingMenuIngredient[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [err, setErr] = useState("");
  const [notice, setNotice] = useState("");
  const [keyword, setKeyword] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "DIRECT" | "VIRTUAL">("ALL");

  const [form, setForm] = useState<IngredientForm>(EMPTY_FORM);

  const generatedCode = useMemo(() => generateIngredientCode(form), [form]);

  const generatedVirtualCode = useMemo(
    () => generateVirtualCodeFromRaw(form),
    [form],
  );

  const parentOptions = useMemo(
    () => items.filter((item) => !item.parentId && item.isStockCounted),
    [items],
  );

  const filteredItems = useMemo(() => {
    const q = keyword.trim().toLowerCase();

    return items.filter((item) => {
      if (typeFilter === "DIRECT" && item.parentId) return false;
      if (typeFilter === "VIRTUAL" && !item.parentId) return false;

      if (!q) return true;

      const text = [
        item.code,
        item.name,
        item.category || "",
        item.storageUnit || "",
        item.usageUnit || "",
        item.parentCode || "",
        item.parentName || "",
      ]
        .join(" ")
        .toLowerCase();

      return text.includes(q);
    });
  }, [items, keyword, typeFilter]);

  const virtualPreview = useMemo(() => {
    const parentInputQty = Number(form.parentInputQty);
    const virtualOutputQty = Number(form.virtualOutputQty);

    if (
      !Number.isFinite(parentInputQty) ||
      !Number.isFinite(virtualOutputQty) ||
      virtualOutputQty <= 0
    ) {
      return "";
    }

    const ratio = parentInputQty / virtualOutputQty;

    if (form.mode === "DIRECT" && form.directKind === "RAW" && form.createVirtualFromRaw) {
      return `1 ${form.virtualUsageUnit || "unit"} ${generatedVirtualCode} = ${formatNumber(
        ratio,
      )} ${form.usageUnit || "unit"} ${generatedCode}`;
    }

    if (form.mode === "VIRTUAL") {
      const parent = parentOptions.find(
        (item) => Number(item.id) === Number(form.parentIngredientId),
      );

      if (!parent) return "";

      return `1 ${form.usageUnit || "unit"} ${generatedCode} = ${formatNumber(
        ratio,
      )} ${parent.usageUnit || parent.storageUnit || "unit"} ${parent.code}`;
    }

    return "";
  }, [form, parentOptions, generatedCode, generatedVirtualCode]);

  async function load() {
    setLoading(true);
    setErr("");

    try {
      const data = await marketingApi.listMenuIngredients({
        includeVirtual: true,
        limit: 2000,
        offset: 0,
      });

      setItems(data.items || []);
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Không tải được danh sách nguyên liệu");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function updateForm(patch: Partial<IngredientForm>) {
    setForm((current) => {
      const next = { ...current, ...patch };

      if (patch.family !== undefined) {
        if (next.family === "MILK") {
          next.storageUnit = "l";
          next.usageUnit = "ml";
          next.conversionRatio = "1000";
        } else if (next.family === "PACKAGING" || next.family === "CONSUMABLE") {
          next.storageUnit = "cai";
          next.usageUnit = "cai";
          next.conversionRatio = "1";
        } else if (next.family === "BAKERY") {
          next.storageUnit = "piece";
          next.usageUnit = "piece";
          next.conversionRatio = "1";
        } else {
          next.storageUnit = "kg";
          next.usageUnit = "gr";
          next.conversionRatio = "1000";
        }

        if (next.mode === "DIRECT" && next.directKind === "RAW") {
          next.virtualUsageUnit = suggestVirtualUsageUnit(next.family, next.usageUnit);
        }
      }

      if (patch.mode === "VIRTUAL") {
        next.directKind = "DIRECT";
        next.createVirtualFromRaw = false;
        next.category = "PREP";
        next.storageUnit = next.usageUnit || "ml";
        next.conversionRatio = "1";
      }

      if (patch.mode === "DIRECT") {
        next.parentIngredientId = "";
      }

      if (
        patch.mode !== undefined ||
        patch.family !== undefined ||
        patch.directKind !== undefined
      ) {
        next.category = suggestCategory(
          next.mode,
          next.family,
          next.directKind,
        );
      }

      if (patch.family !== undefined || patch.usageUnit !== undefined) {
        next.countSheetType = suggestCountSheetType(next.family, next.usageUnit);
      }

      return next;
    });
  }

  function validateForm() {
    if (!form.name.trim()) return "Tên nguyên liệu không được để trống";
    if (!generatedCode.trim()) return "Không sinh được mã nguyên liệu";
    if (!form.usageUnit.trim()) return "Đơn vị sử dụng không được để trống";
    if (!form.countSheetType.trim()) return "Loại kiểm kê không được để trống";

    const conversionRatio = Number(form.conversionRatio || 1);
    if (!Number.isFinite(conversionRatio) || conversionRatio <= 0) {
      return "Tỷ lệ quy đổi phải lớn hơn 0";
    }

    if (form.costPerStorageUnit.trim()) {
      const cost = Number(form.costPerStorageUnit);
      if (!Number.isFinite(cost) || cost < 0) return "Giá vốn không hợp lệ";
    }

    if (form.mode === "VIRTUAL") {
      if (!form.parentIngredientId) return "Nguyên liệu ảo phải chọn nguyên liệu cha";

      const parentInputQty = Number(form.parentInputQty);
      const virtualOutputQty = Number(form.virtualOutputQty);

      if (!Number.isFinite(parentInputQty) || parentInputQty <= 0) {
        return "Số lượng nguyên liệu cha phải lớn hơn 0";
      }

      if (!Number.isFinite(virtualOutputQty) || virtualOutputQty <= 0) {
        return "Sản lượng nguyên liệu ảo phải lớn hơn 0";
      }
    }

    if (form.mode === "DIRECT" && form.directKind === "RAW" && form.createVirtualFromRaw) {
      if (!form.virtualName.trim()) {
        return "Vui lòng nhập tên nguyên liệu sơ chế sẽ tạo từ nguyên liệu thô";
      }

      if (!form.virtualUsageUnit.trim()) {
        return "Đơn vị nguyên liệu sơ chế không được để trống";
      }

      const parentInputQty = Number(form.parentInputQty);
      const virtualOutputQty = Number(form.virtualOutputQty);

      if (!Number.isFinite(parentInputQty) || parentInputQty <= 0) {
        return "Số lượng nguyên liệu thô dùng để sơ chế phải lớn hơn 0";
      }

      if (!Number.isFinite(virtualOutputQty) || virtualOutputQty <= 0) {
        return "Sản lượng sơ chế tạo ra phải lớn hơn 0";
      }
    }

    return "";
  }

  async function handleCreateIngredient() {
    const validation = validateForm();
    if (validation) {
      setNotice("");
      setErr(validation);
      return;
    }

    setSaving(true);
    setErr("");
    setNotice("");

    try {
      if (form.mode === "VIRTUAL") {
        await marketingApi.createMenuIngredient({
          mode: "VIRTUAL",
          code: generatedCode,
          name: form.name.trim(),
          category: form.category.trim() || "PREP",
          storageUnit: form.storageUnit.trim() || form.usageUnit.trim(),
          usageUnit: form.usageUnit.trim(),
          conversionRatio: Number(form.conversionRatio || 1),
          costPerStorageUnit: null,
          countSheetType: form.countSheetType,
          toleranceBuffer: Number(form.toleranceBuffer || 0),
          parentIngredientId: Number(form.parentIngredientId),
          parentInputQty: Number(form.parentInputQty),
          virtualOutputQty: Number(form.virtualOutputQty),
        });

        setNotice(`Đã tạo nguyên liệu sơ chế ${generatedCode}.`);
      } else {
        const created = await marketingApi.createMenuIngredient({
          mode: "DIRECT",
          code: generatedCode,
          name: form.name.trim(),
          category: form.category.trim() || null,
          storageUnit: form.storageUnit.trim() || form.usageUnit.trim(),
          usageUnit: form.usageUnit.trim(),
          conversionRatio: Number(form.conversionRatio || 1),
          costPerStorageUnit: form.costPerStorageUnit.trim()
            ? Number(form.costPerStorageUnit)
            : null,
          countSheetType: form.countSheetType,
          toleranceBuffer: Number(form.toleranceBuffer || 0),
        });

        if (form.directKind === "RAW" && form.createVirtualFromRaw) {
          await marketingApi.createMenuIngredient({
            mode: "VIRTUAL",
            code: generatedVirtualCode,
            name: form.virtualName.trim(),
            category: "PREP",
            storageUnit: form.virtualUsageUnit.trim(),
            usageUnit: form.virtualUsageUnit.trim(),
            conversionRatio: 1,
            costPerStorageUnit: null,
            countSheetType: suggestCountSheetType(form.family, form.virtualUsageUnit),
            toleranceBuffer: 0,
            parentIngredientId: created.id,
            parentInputQty: Number(form.parentInputQty),
            virtualOutputQty: Number(form.virtualOutputQty),
          });

          setNotice(
            `Đã tạo ${generatedCode} và nguyên liệu sơ chế ${generatedVirtualCode}. Tồn kho ban đầu của nguyên liệu thô là 0.`,
          );
        } else {
          setNotice(
            `Đã tạo nguyên liệu ${generatedCode}. Tồn kho ban đầu là 0, cần nhập kho bằng phiếu nhập.`,
          );
        }
      }

      setForm(EMPTY_FORM);

      await load();
    } catch (e: any) {
      setErr(e?.response?.data?.message || "Tạo nguyên liệu thất bại");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={pageStyle}>
      <section style={heroStyle}>
        <div>
          <Link to="/office/marketing" style={backLinkStyle}>
            ← Marketing dashboard
          </Link>
          <h1 style={{ margin: "8px 0" }}>Ingredient Catalog</h1>
          <p style={heroTextStyle}>
            Khai báo nguyên liệu master cho business. Trang này không nhập số lượng tồn kho; sau khi tạo
            nguyên liệu trực tiếp, hãy nhập kho bằng phiếu nhập ở module inventory.
          </p>
        </div>

        <div style={heroActionsStyle}>
          <Link to="/office/marketing/menu" style={secondaryLinkStyle}>
            Quản lý menu
          </Link>
        </div>
      </section>

      {notice ? <div style={successBannerStyle}>{notice}</div> : null}
      {err ? <div style={errorBannerStyle}>{err}</div> : null}

      <section style={twoColStyle}>
        <div style={cardStyle}>
          <h2 style={sectionTitleStyle}>Tạo nguyên liệu mới</h2>

          <div style={modeRowStyle}>
            <button
              type="button"
              onClick={() => updateForm({ mode: "DIRECT" })}
              style={form.mode === "DIRECT" ? primaryButtonStyle : secondaryButtonStyle}
            >
              Nguyên liệu trực tiếp
            </button>
            <button
              type="button"
              onClick={() => updateForm({ mode: "VIRTUAL" })}
              style={form.mode === "VIRTUAL" ? primaryButtonStyle : secondaryButtonStyle}
            >
              Nguyên liệu ảo / sơ chế
            </button>
          </div>

          <div style={infoBoxStyle}>
            {form.mode === "DIRECT"
              ? "Dùng cho nguyên liệu thật trong kho như trà, sữa, cà phê bột, ly nhựa. Nếu là RAW có thể tạo luôn nguyên liệu sơ chế đi kèm."
              : "Dùng cho bán thành phẩm như cốt trà, cốt cà phê, nước đường. Khi bán sẽ trừ về nguyên liệu cha."}
          </div>

          <div style={gridStyle}>
            <label style={fieldStyle}>
              <span style={fieldLabelStyle}>Tên nguyên liệu</span>
              <input
                value={form.name}
                onChange={(event) => updateForm({ name: event.target.value })}
                placeholder="VD: Trà oolong, Cốt trà oolong, Bánh croissant"
                style={inputStyle}
              />
            </label>

            <label style={fieldStyle}>
              <span style={fieldLabelStyle}>Nhóm mã</span>
              <select
                value={form.family}
                onChange={(event) =>
                  updateForm({ family: event.target.value as IngredientFamily })
                }
                style={inputStyle}
              >
                {FAMILY_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            {form.family === "OTHER" ? (
              <label style={fieldStyle}>
                <span style={fieldLabelStyle}>Mã nhóm tùy chỉnh</span>
                <input
                  value={form.customFamilyCode}
                  onChange={(event) =>
                    updateForm({ customFamilyCode: event.target.value })
                  }
                  placeholder="VD: SAUCE, SYRUP"
                  style={inputStyle}
                />
              </label>
            ) : null}

            {form.mode === "DIRECT" ? (
              <label style={fieldStyle}>
                <span style={fieldLabelStyle}>Loại nguyên liệu</span>
                <select
                  value={form.directKind}
                  onChange={(event) =>
                    updateForm({ directKind: event.target.value as "RAW" | "DIRECT" })
                  }
                  style={inputStyle}
                >
                  <option value="RAW">Nguyên liệu thô / RAW</option>
                  <option value="DIRECT">Dùng trực tiếp, không cần RAW</option>
                </select>
              </label>
            ) : null}

            <div style={{ ...fieldStyle, gridColumn: "1 / -1" }}>
              <span style={fieldLabelStyle}>Mã hệ thống tự sinh</span>
              <div style={codePreviewStyle}>{generatedCode}</div>
              <div style={hintTextStyle}>
                Mã được sinh từ loại nguyên liệu + tên: bỏ dấu, viết hoa, thay khoảng trắng bằng dấu gạch dưới.
              </div>
            </div>

            {form.mode === "DIRECT" && form.directKind === "RAW" ? (
              <div style={{ ...rawPrepBoxStyle, gridColumn: "1 / -1" }}>
                <label style={checkFieldStyle}>
                  <input
                    type="checkbox"
                    checked={form.createVirtualFromRaw}
                    onChange={(event) =>
                      updateForm({ createVirtualFromRaw: event.target.checked })
                    }
                  />
                  <span>Tạo luôn nguyên liệu sơ chế / nguyên liệu ảo từ nguyên liệu thô này</span>
                </label>

                {form.createVirtualFromRaw ? (
                  <div style={gridStyle}>
                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Tên nguyên liệu sơ chế</span>
                      <input
                        value={form.virtualName}
                        onChange={(event) => updateForm({ virtualName: event.target.value })}
                        placeholder="VD: Cốt trà oolong, Cốt cà phê phin"
                        style={inputStyle}
                      />
                    </label>

                    <div style={fieldStyle}>
                      <span style={fieldLabelStyle}>Mã sơ chế tự sinh</span>
                      <div style={codePreviewStyle}>{generatedVirtualCode}</div>
                    </div>

                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Số lượng nguyên liệu thô dùng</span>
                      <input
                        value={form.parentInputQty}
                        onChange={(event) =>
                          updateForm({ parentInputQty: event.target.value })
                        }
                        placeholder="VD: 50"
                        style={inputStyle}
                      />
                    </label>

                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Sản lượng sơ chế tạo ra</span>
                      <input
                        value={form.virtualOutputQty}
                        onChange={(event) =>
                          updateForm({ virtualOutputQty: event.target.value })
                        }
                        placeholder="VD: 1000"
                        style={inputStyle}
                      />
                    </label>

                    <label style={fieldStyle}>
                      <span style={fieldLabelStyle}>Đơn vị sơ chế dùng trong công thức</span>
                      <input
                        value={form.virtualUsageUnit}
                        onChange={(event) =>
                          updateForm({ virtualUsageUnit: event.target.value })
                        }
                        placeholder="VD: ml, gr, piece"
                        style={inputStyle}
                      />
                    </label>

                    {virtualPreview ? (
                      <div style={{ ...infoBoxStyle, gridColumn: "1 / -1" }}>
                        {virtualPreview}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            <label style={fieldStyle}>
              <span style={fieldLabelStyle}>Category nội bộ</span>
              <input
                value={form.category}
                onChange={(event) => updateForm({ category: event.target.value })}
                placeholder="RAW, PREP, BAKERY..."
                style={inputStyle}
              />
            </label>

            <label style={fieldStyle}>
              <span style={fieldLabelStyle}>Loại kiểm kê</span>
              <select
                value={form.countSheetType}
                onChange={(event) => updateForm({ countSheetType: event.target.value })}
                style={inputStyle}
              >
                {COUNT_SHEET_OPTIONS.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>

            <label style={fieldStyle}>
              <span style={fieldLabelStyle}>Đơn vị nhập kho</span>
              <input
                value={form.storageUnit}
                onChange={(event) => updateForm({ storageUnit: event.target.value })}
                placeholder="kg, l, piece, cái..."
                style={inputStyle}
              />
            </label>

            <label style={fieldStyle}>
              <span style={fieldLabelStyle}>Đơn vị dùng trong công thức</span>
              <input
                value={form.usageUnit}
                onChange={(event) => updateForm({ usageUnit: event.target.value })}
                placeholder="gr, ml, piece, cái..."
                style={inputStyle}
              />
            </label>

            <label style={fieldStyle}>
              <span style={fieldLabelStyle}>Tỷ lệ quy đổi</span>
              <input
                value={form.conversionRatio}
                onChange={(event) =>
                  updateForm({ conversionRatio: event.target.value })
                }
                placeholder="VD: 1000 nếu 1kg = 1000gr"
                style={inputStyle}
              />
            </label>

            <label style={fieldStyle}>
              <span style={fieldLabelStyle}>Giá vốn / đơn vị nhập kho</span>
              <input
                value={form.costPerStorageUnit}
                onChange={(event) =>
                  updateForm({ costPerStorageUnit: event.target.value })
                }
                placeholder="VD: 120000"
                style={inputStyle}
              />
            </label>

            {form.mode === "VIRTUAL" ? (
              <>
                <label style={fieldStyle}>
                  <span style={fieldLabelStyle}>Nguyên liệu cha</span>
                  <select
                    value={form.parentIngredientId}
                    onChange={(event) =>
                      updateForm({ parentIngredientId: event.target.value })
                    }
                    style={inputStyle}
                  >
                    <option value="">Chọn nguyên liệu cha</option>
                    {parentOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.code} — {item.name} ({item.usageUnit || item.storageUnit})
                      </option>
                    ))}
                  </select>
                </label>

                <label style={fieldStyle}>
                  <span style={fieldLabelStyle}>Số lượng nguyên liệu cha</span>
                  <input
                    value={form.parentInputQty}
                    onChange={(event) =>
                      updateForm({ parentInputQty: event.target.value })
                    }
                    placeholder="VD: 100"
                    style={inputStyle}
                  />
                </label>

                <label style={fieldStyle}>
                  <span style={fieldLabelStyle}>Sản lượng tạo ra</span>
                  <input
                    value={form.virtualOutputQty}
                    onChange={(event) =>
                      updateForm({ virtualOutputQty: event.target.value })
                    }
                    placeholder="VD: 200"
                    style={inputStyle}
                  />
                </label>

                {form.mode === "VIRTUAL" && virtualPreview ? (
                  <div style={{ ...infoBoxStyle, gridColumn: "1 / -1" }}>
                    {virtualPreview}
                  </div>
                ) : null}
              </>
            ) : null}
          </div>

          <div style={{ display: "flex", gap: 10, marginTop: 16 }}>
            <button
              type="button"
              style={primaryButtonStyle}
              onClick={handleCreateIngredient}
              disabled={saving}
            >
              {saving ? "Đang tạo..." : "Tạo nguyên liệu"}
            </button>
            <button
              type="button"
              style={secondaryButtonStyle}
              onClick={() => setForm(EMPTY_FORM)}
            >
              Reset form
            </button>
          </div>
        </div>

        <div style={cardStyle}>
          <div style={sectionHeaderStyle}>
            <div>
              <h2 style={sectionTitleStyle}>Danh sách nguyên liệu</h2>
              <p style={hintTextStyle}>
                Tổng {items.length} nguyên liệu · đang hiển thị {filteredItems.length}
              </p>
            </div>
            <button type="button" style={secondaryButtonStyle} onClick={load}>
              Làm mới
            </button>
          </div>

          <div style={filterGridStyle}>
            <input
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="Tìm mã, tên, category..."
              style={inputStyle}
            />
            <select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value as any)}
              style={inputStyle}
            >
              <option value="ALL">Tất cả</option>
              <option value="DIRECT">Trực tiếp</option>
              <option value="VIRTUAL">Ảo / sơ chế</option>
            </select>
          </div>

          {loading ? <div style={panelStyle}>Đang tải nguyên liệu...</div> : null}

          {!loading ? (
            <div style={tableWrapStyle}>
              <table style={tableStyle}>
                <thead>
                  <tr>
                    <th style={thStyle}>Mã</th>
                    <th style={thStyle}>Tên</th>
                    <th style={thStyle}>Loại</th>
                    <th style={thStyle}>Đơn vị</th>
                    <th style={thStyle}>Quy đổi</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredItems.map((item) => (
                    <tr key={item.id}>
                      <td style={tdStyle}>
                        <strong>{item.code}</strong>
                        <div style={hintTextStyle}>{item.category || "—"}</div>
                      </td>
                      <td style={tdStyle}>{item.name}</td>
                      <td style={tdStyle}>
                        {item.parentId ? (
                          <span style={orangeBadgeStyle}>Ảo</span>
                        ) : (
                          <span style={greenBadgeStyle}>Trực tiếp</span>
                        )}
                      </td>
                      <td style={tdStyle}>
                        {item.storageUnit || "—"} → {item.usageUnit || "—"}
                      </td>
                      <td style={tdStyle}>
                        {item.parentId ? (
                          <div>
                            1 {item.usageUnit} = {formatNumber(item.processingRatio)}{" "}
                            {item.parentCode}
                            <div style={hintTextStyle}>{item.parentName}</div>
                          </div>
                        ) : (
                          <div>
                            1 {item.storageUnit || "unit"} ={" "}
                            {formatNumber(item.conversionRatio)} {item.usageUnit || "unit"}
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}

                  {filteredItems.length === 0 ? (
                    <tr>
                      <td style={tdStyle} colSpan={5}>
                        Chưa có nguyên liệu phù hợp.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>
      </section>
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
  gap: 16,
  flexWrap: "wrap",
};

const heroTextStyle: React.CSSProperties = {
  color: "#6b7280",
  margin: 0,
  maxWidth: 780,
};

const heroActionsStyle: React.CSSProperties = {
  display: "flex",
  gap: 10,
  alignItems: "flex-start",
};

const twoColStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "minmax(360px, 0.95fr) minmax(420px, 1.05fr)",
  gap: 16,
  alignItems: "start",
};

const cardStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #d9dce1",
  borderRadius: 18,
  padding: 18,
};

const sectionHeaderStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  gap: 12,
  alignItems: "flex-start",
  marginBottom: 12,
};

const sectionTitleStyle: React.CSSProperties = { margin: "0 0 8px" };

const gridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
  gap: 12,
  marginTop: 14,
};

const filterGridStyle: React.CSSProperties = {
  display: "grid",
  gridTemplateColumns: "1fr 180px",
  gap: 10,
  marginBottom: 12,
};

const fieldStyle: React.CSSProperties = { display: "grid", gap: 6 };

const fieldLabelStyle: React.CSSProperties = {
  fontWeight: 800,
  color: "#374151",
};

const inputStyle: React.CSSProperties = {
  border: "1px solid #d9dce1",
  borderRadius: 12,
  padding: "10px 12px",
  width: "100%",
  boxSizing: "border-box",
};

const checkFieldStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: 8,
};

const modeRowStyle: React.CSSProperties = {
  display: "flex",
  gap: 10,
  flexWrap: "wrap",
  marginBottom: 12,
};

const primaryButtonStyle: React.CSSProperties = {
  border: "1px solid #2f5c4f",
  background: "#2f5c4f",
  color: "#fff",
  borderRadius: 10,
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 800,
};

const secondaryButtonStyle: React.CSSProperties = {
  border: "1px solid #d9dce1",
  background: "#fff",
  color: "#374151",
  borderRadius: 10,
  padding: "10px 14px",
  cursor: "pointer",
  fontWeight: 800,
};

const secondaryLinkStyle: React.CSSProperties = {
  ...secondaryButtonStyle,
  textDecoration: "none",
};

const backLinkStyle: React.CSSProperties = {
  color: "#6b7280",
  textDecoration: "none",
  fontWeight: 800,
};

const infoBoxStyle: React.CSSProperties = {
  border: "1px solid #bfdbfe",
  background: "#eff6ff",
  color: "#1d4ed8",
  borderRadius: 12,
  padding: 12,
  fontSize: 13,
};

const rawPrepBoxStyle: React.CSSProperties = {
  border: "1px solid #bbf7d0",
  background: "#f0fdf4",
  borderRadius: 14,
  padding: 14,
  display: "grid",
  gap: 12,
};

const codePreviewStyle: React.CSSProperties = {
  border: "1px solid #d9dce1",
  background: "#f8fafc",
  borderRadius: 12,
  padding: "12px 14px",
  fontFamily: "monospace",
  fontWeight: 900,
  color: "#2f5c4f",
};

const hintTextStyle: React.CSSProperties = {
  color: "#6b7280",
  fontSize: 12,
  lineHeight: 1.45,
};

const successBannerStyle: React.CSSProperties = {
  border: "1px solid #86efac",
  background: "#ecfdf5",
  color: "#166534",
  borderRadius: 14,
  padding: 14,
  fontWeight: 700,
};

const errorBannerStyle: React.CSSProperties = {
  border: "1px solid #fca5a5",
  background: "#fef2f2",
  color: "#b91c1c",
  borderRadius: 14,
  padding: 14,
  fontWeight: 700,
};

const panelStyle: React.CSSProperties = {
  background: "#fff",
  border: "1px solid #d9dce1",
  borderRadius: 14,
  padding: 14,
};

const tableWrapStyle: React.CSSProperties = {
  overflowX: "auto",
  maxHeight: 620,
  overflowY: "auto",
};

const tableStyle: React.CSSProperties = {
  width: "100%",
  borderCollapse: "collapse",
};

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

const greenBadgeStyle: React.CSSProperties = {
  borderRadius: 999,
  padding: "4px 8px",
  background: "#ecfdf5",
  color: "#166534",
  fontWeight: 900,
  fontSize: 12,
};

const orangeBadgeStyle: React.CSSProperties = {
  borderRadius: 999,
  padding: "4px 8px",
  background: "#fff7ed",
  color: "#c2410c",
  fontWeight: 900,
  fontSize: 12,
};