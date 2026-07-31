"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import { Nav } from "@/components/Nav";
import { Plus, ScanBarcode, Trash2, X } from "lucide-react";

interface Brand {
  id: string;
  name: string;
}
interface Category {
  id: string;
  name: string;
}
interface Supplier {
  id: string;
  name: string;
}
interface ProductRow {
  id: string;
  productCode: string;
  barcode: string;
  isBarcodeGenerated: boolean;
  modelName: string;
  gender: string;
  size: string;
  color: string;
  sellingPrice: string;
  purchasePrice: string;
  gstPercent: string;
  maxDiscountPercent: string;
  quantity: number;
  brand?: Brand;
  category?: Category;
}

const emptyForm = {
  productCode: "",
  barcode: "",
  brandId: "",
  categoryId: "",
  modelName: "",
  gender: "UNISEX",
  size: "",
  color: "",
  material: "",
  purchasePrice: "",
  sellingPrice: "",
  gstPercent: "12",
  maxDiscountPercent: "0",
  supplierId: "",
  rackNumber: "",
  shelfNumber: "",
  boxNumber: "",
  quantity: "0",
  lowStockThreshold: "3",
};

export default function ProductsPage() {
  const router = useRouter();
  const [isOwner, setIsOwner] = useState(false);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);

  const [form, setForm] = useState(emptyForm);
  const [newBrand, setNewBrand] = useState("");
  const [newCategory, setNewCategory] = useState("");
  const [showQuickAdd, setShowQuickAdd] = useState<"brand" | "category" | null>(null);
  const [showCatalogManager, setShowCatalogManager] = useState(false);

  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [barcodeModal, setBarcodeModal] = useState<{ barcode: string; url: string } | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (!stored) {
      router.push("/login");
      return;
    }
    const user = JSON.parse(stored);
    if (user.role === "CASHIER") {
      router.push("/pos");
      return;
    }
    setIsOwner(user.role === "OWNER");
    loadAll();
  }, [router]);

  async function loadAll() {
    try {
      const [b, c, s, p] = await Promise.all([
        apiClient.get<Brand[]>("/catalog/brands"),
        apiClient.get<Category[]>("/catalog/categories"),
        apiClient.get<Supplier[]>("/catalog/suppliers"),
        apiClient.get<{ items: ProductRow[] }>("/products", { params: { pageSize: 50 } }),
      ]);
      setBrands(b.data);
      setCategories(c.data);
      setSuppliers(s.data);
      setProducts(p.data.items);
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to load data");
    }
  }

  async function refreshProducts(searchTerm?: string) {
    try {
      const { data } = await apiClient.get<{ items: ProductRow[] }>("/products", {
        params: { pageSize: 50, search: searchTerm || undefined },
      });
      setProducts(data.items);
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to search products");
    }
  }

  async function addBrand() {
    if (!newBrand.trim()) return;
    const { data } = await apiClient.post<Brand>("/catalog/brands", { name: newBrand.trim() });
    setBrands((prev) => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
    setForm((f) => ({ ...f, brandId: data.id }));
    setNewBrand("");
    setShowQuickAdd(null);
  }

  async function addCategory() {
    if (!newCategory.trim()) return;
    const { data } = await apiClient.post<Category>("/catalog/categories", { name: newCategory.trim() });
    setCategories((prev) => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
    setForm((f) => ({ ...f, categoryId: data.id }));
    setNewCategory("");
    setShowQuickAdd(null);
  }

  function updateField(key: keyof typeof emptyForm, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!form.brandId || !form.categoryId) {
      setError("Please select (or quick-add) a Brand and Category first.");
      return;
    }

    setSubmitting(true);
    try {
      const payload: any = {
        productCode: form.productCode,
        brandId: form.brandId,
        categoryId: form.categoryId,
        modelName: form.modelName,
        gender: form.gender,
        size: form.size,
        color: form.color,
        purchasePrice: Number(form.purchasePrice),
        sellingPrice: Number(form.sellingPrice),
        gstPercent: Number(form.gstPercent),
        maxDiscountPercent: Number(form.maxDiscountPercent),
        quantity: Number(form.quantity),
        lowStockThreshold: Number(form.lowStockThreshold),
      };
      if (form.barcode) payload.barcode = form.barcode;
      if (form.material) payload.material = form.material;
      if (form.supplierId) payload.supplierId = form.supplierId;
      if (form.rackNumber) payload.rackNumber = form.rackNumber;
      if (form.shelfNumber) payload.shelfNumber = form.shelfNumber;
      if (form.boxNumber) payload.boxNumber = form.boxNumber;

      const { data } = await apiClient.post("/products", payload);
      setSuccess(
        `Added "${data.modelName}" — barcode: ${data.barcode}${data.isBarcodeGenerated ? " (auto-generated)" : ""}`
      );
      setForm(emptyForm);
      refreshProducts(search);
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to create product");
    } finally {
      setSubmitting(false);
    }
  }

  async function viewBarcode(barcode: string) {
    const { data } = await apiClient.get(`/products/barcode/${encodeURIComponent(barcode)}/image`, {
      responseType: "blob",
    });
    const url = URL.createObjectURL(data);
    setBarcodeModal({ barcode, url });
  }

  async function deleteProduct(p: ProductRow) {
    if (!confirm(`Remove "${p.modelName}" (${p.size}/${p.color})? It will no longer show up in POS or inventory.`)) {
      return;
    }
    setError(null);
    try {
      await apiClient.delete(`/products/${p.id}`);
      setProducts((prev) => prev.filter((x) => x.id !== p.id));
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to delete product");
    }
  }

  async function updateMaxDiscount(p: ProductRow, value: number) {
    try {
      await apiClient.patch(`/products/${p.id}`, { maxDiscountPercent: value });
      setProducts((prev) =>
        prev.map((x) => (x.id === p.id ? { ...x, maxDiscountPercent: String(value) } : x))
      );
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to update discount limit");
    }
  }

  async function deleteBrand(id: string) {
    if (!confirm("Delete this brand?")) return;
    try {
      await apiClient.delete(`/catalog/brands/${id}`);
      setBrands((prev) => prev.filter((b) => b.id !== id));
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to delete brand");
    }
  }

  async function deleteCategory(id: string) {
    if (!confirm("Delete this category?")) return;
    try {
      await apiClient.delete(`/catalog/categories/${id}`);
      setCategories((prev) => prev.filter((c) => c.id !== id));
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to delete category");
    }
  }

  async function deleteSupplier(id: string) {
    if (!confirm("Delete this supplier?")) return;
    try {
      await apiClient.delete(`/catalog/suppliers/${id}`);
      setSuppliers((prev) => prev.filter((s) => s.id !== id));
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to delete supplier");
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Nav />
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        {/* Manage catalog (brands/categories/suppliers) - Owner only */}
        {isOwner && (
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <button
              onClick={() => setShowCatalogManager((v) => !v)}
              className="text-sm font-semibold text-slate-800 flex items-center gap-2"
            >
              Manage Brands / Categories / Suppliers {showCatalogManager ? "▲" : "▼"}
            </button>
            {showCatalogManager && (
              <div className="grid grid-cols-3 gap-4 mt-4">
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Brands</h3>
                  <div className="space-y-1">
                    {brands.map((b) => (
                      <div key={b.id} className="flex items-center justify-between text-sm bg-slate-50 rounded px-2 py-1">
                        <span>{b.name}</span>
                        <button onClick={() => deleteBrand(b.id)} className="text-slate-400 hover:text-red-600">
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                    {brands.length === 0 && <p className="text-xs text-slate-400">None yet</p>}
                  </div>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Categories</h3>
                  <div className="space-y-1">
                    {categories.map((c) => (
                      <div key={c.id} className="flex items-center justify-between text-sm bg-slate-50 rounded px-2 py-1">
                        <span>{c.name}</span>
                        <button onClick={() => deleteCategory(c.id)} className="text-slate-400 hover:text-red-600">
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                    {categories.length === 0 && <p className="text-xs text-slate-400">None yet</p>}
                  </div>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-slate-500 uppercase mb-2">Suppliers</h3>
                  <div className="space-y-1">
                    {suppliers.map((s) => (
                      <div key={s.id} className="flex items-center justify-between text-sm bg-slate-50 rounded px-2 py-1">
                        <span>{s.name}</span>
                        <button onClick={() => deleteSupplier(s.id)} className="text-slate-400 hover:text-red-600">
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                    {suppliers.length === 0 && <p className="text-xs text-slate-400">None yet</p>}
                  </div>
                </div>
                <p className="col-span-3 text-xs text-slate-400">
                  Deleting a brand/category/supplier only works if no product currently uses it — reassign or
                  remove those products first. To add new ones, use the + button next to the field in the form below.
                </p>
              </div>
            )}
          </div>
        )}

        {/* Add product form */}
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-800">Add Product</h2>

          {error && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-2">{error}</div>}
          {success && (
            <div className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md p-2">
              {success}
            </div>
          )}

          <div className="grid grid-cols-4 gap-3">
            <Field label="Product Code (SKU)" required>
              <input
                required
                value={form.productCode}
                onChange={(e) => updateField("productCode", e.target.value)}
                className="input"
                placeholder="e.g. BATA-FML-001"
              />
            </Field>

            <Field label="Barcode (leave blank to auto-generate)">
              <input
                value={form.barcode}
                onChange={(e) => updateField("barcode", e.target.value)}
                className="input"
                placeholder="manufacturer barcode, optional"
              />
            </Field>

            <Field label="Brand" required>
              <div className="flex gap-1">
                <select
                  required
                  value={form.brandId}
                  onChange={(e) => updateField("brandId", e.target.value)}
                  className="input"
                >
                  <option value="">Select...</option>
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowQuickAdd(showQuickAdd === "brand" ? null : "brand")}
                  className="px-2 border border-slate-300 rounded-md"
                >
                  <Plus size={14} />
                </button>
              </div>
              {showQuickAdd === "brand" && (
                <div className="flex gap-1 mt-1">
                  <input
                    value={newBrand}
                    onChange={(e) => setNewBrand(e.target.value)}
                    placeholder="New brand name"
                    className="input"
                  />
                  <button type="button" onClick={addBrand} className="btn-dark px-3">
                    Add
                  </button>
                </div>
              )}
            </Field>

            <Field label="Category" required>
              <div className="flex gap-1">
                <select
                  required
                  value={form.categoryId}
                  onChange={(e) => updateField("categoryId", e.target.value)}
                  className="input"
                >
                  <option value="">Select...</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setShowQuickAdd(showQuickAdd === "category" ? null : "category")}
                  className="px-2 border border-slate-300 rounded-md"
                >
                  <Plus size={14} />
                </button>
              </div>
              {showQuickAdd === "category" && (
                <div className="flex gap-1 mt-1">
                  <input
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="New category name"
                    className="input"
                  />
                  <button type="button" onClick={addCategory} className="btn-dark px-3">
                    Add
                  </button>
                </div>
              )}
            </Field>

            <Field label="Model Name" required>
              <input
                required
                value={form.modelName}
                onChange={(e) => updateField("modelName", e.target.value)}
                className="input"
                placeholder="e.g. Classic Derby"
              />
            </Field>

            <Field label="Gender" required>
              <select value={form.gender} onChange={(e) => updateField("gender", e.target.value)} className="input">
                <option value="MEN">Men</option>
                <option value="WOMEN">Women</option>
                <option value="UNISEX">Unisex</option>
                <option value="KIDS">Kids</option>
              </select>
            </Field>

            <Field label="Size" required>
              <input required value={form.size} onChange={(e) => updateField("size", e.target.value)} className="input" placeholder="e.g. 9" />
            </Field>

            <Field label="Color" required>
              <input required value={form.color} onChange={(e) => updateField("color", e.target.value)} className="input" placeholder="e.g. Black" />
            </Field>

            <Field label="Material">
              <input value={form.material} onChange={(e) => updateField("material", e.target.value)} className="input" placeholder="e.g. Leather" />
            </Field>

            <Field label="Purchase Price (₹)" required>
              <input
                required
                type="number"
                step="0.01"
                value={form.purchasePrice}
                onChange={(e) => updateField("purchasePrice", e.target.value)}
                className="input"
              />
            </Field>

            <Field label="Selling Price (₹)" required>
              <input
                required
                type="number"
                step="0.01"
                value={form.sellingPrice}
                onChange={(e) => updateField("sellingPrice", e.target.value)}
                className="input"
              />
            </Field>

            <Field label="GST %">
              <input
                type="number"
                step="0.1"
                value={form.gstPercent}
                onChange={(e) => updateField("gstPercent", e.target.value)}
                className="input"
              />
            </Field>

            <Field label="Max Discount % (cashier limit)">
              <input
                type="number"
                step="0.1"
                value={form.maxDiscountPercent}
                onChange={(e) => updateField("maxDiscountPercent", e.target.value)}
                className="input"
              />
            </Field>

            <Field label="Supplier">
              <select value={form.supplierId} onChange={(e) => updateField("supplierId", e.target.value)} className="input">
                <option value="">None</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="Rack #">
              <input value={form.rackNumber} onChange={(e) => updateField("rackNumber", e.target.value)} className="input" />
            </Field>

            <Field label="Shelf #">
              <input value={form.shelfNumber} onChange={(e) => updateField("shelfNumber", e.target.value)} className="input" />
            </Field>

            <Field label="Box #">
              <input value={form.boxNumber} onChange={(e) => updateField("boxNumber", e.target.value)} className="input" />
            </Field>

            <Field label="Opening Quantity" required>
              <input
                required
                type="number"
                value={form.quantity}
                onChange={(e) => updateField("quantity", e.target.value)}
                className="input"
              />
            </Field>

            <Field label="Low Stock Threshold">
              <input
                type="number"
                value={form.lowStockThreshold}
                onChange={(e) => updateField("lowStockThreshold", e.target.value)}
                className="input"
              />
            </Field>
          </div>

          <button type="submit" disabled={submitting} className="btn-dark px-5 py-2.5">
            {submitting ? "Saving..." : "Add Product"}
          </button>
        </form>

        {/* Product list */}
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex gap-2">
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && refreshProducts(search)}
              placeholder="Search by name, barcode, rack, size, color..."
              className="input flex-1"
            />
            <button onClick={() => refreshProducts(search)} className="btn-dark px-4">
              Search
            </button>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-600">
              <tr>
                <th className="text-left px-3 py-2">Product</th>
                <th className="text-left px-3 py-2">Barcode</th>
                <th className="text-right px-3 py-2">Price</th>
                <th className="text-right px-3 py-2">Qty</th>
                <th className="text-right px-3 py-2">Max Disc %</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id} className="border-t border-slate-100">
                  <td className="px-3 py-2">
                    <div className="font-medium text-slate-800">{p.modelName}</div>
                    <div className="text-xs text-slate-500">
                      {p.brand?.name} · {p.category?.name} · {p.size}/{p.color}
                    </div>
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">{p.barcode}</td>
                  <td className="px-3 py-2 text-right">₹{Number(p.sellingPrice).toFixed(2)}</td>
                  <td className="px-3 py-2 text-right">{p.quantity}</td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      step="0.1"
                      defaultValue={Number(p.maxDiscountPercent)}
                      onBlur={(e) => {
                        const val = Number(e.target.value);
                        if (val !== Number(p.maxDiscountPercent)) updateMaxDiscount(p, val);
                      }}
                      className="w-16 text-right border border-slate-300 rounded px-1 py-0.5"
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <div className="flex gap-2 justify-end">
                      <button
                        onClick={() => viewBarcode(p.barcode)}
                        className="flex items-center gap-1 text-xs border border-slate-300 rounded-md px-2 py-1"
                      >
                        <ScanBarcode size={12} /> Barcode
                      </button>
                      {isOwner && (
                        <button
                          onClick={() => deleteProduct(p)}
                          className="flex items-center gap-1 text-xs border border-red-200 text-red-600 rounded-md px-2 py-1"
                        >
                          <Trash2 size={12} /> Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {products.length === 0 && (
                <tr>
                  <td colSpan={6} className="text-center text-slate-400 py-8">
                    No products yet — add your first one above
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {barcodeModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setBarcodeModal(null)}>
          <div className="bg-white rounded-xl p-6 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold text-slate-800">Barcode</h3>
              <button onClick={() => setBarcodeModal(null)}>
                <X size={18} />
              </button>
            </div>
            <img src={barcodeModal.url} alt={barcodeModal.barcode} className="w-full" />
            <a
              href={barcodeModal.url}
              download={`${barcodeModal.barcode}.png`}
              className="btn-dark px-4 py-2 mt-3 inline-block text-center w-full"
            >
              Download to print
            </a>
          </div>
        </div>
      )}

      <style jsx global>{`
        .input {
          width: 100%;
          border: 1px solid #cbd5e1;
          border-radius: 0.375rem;
          padding: 0.5rem 0.75rem;
          font-size: 0.875rem;
        }
        .btn-dark {
          background-color: #0f172a;
          color: white;
          border-radius: 0.375rem;
          font-size: 0.875rem;
          font-weight: 500;
        }
      `}</style>
    </div>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="text-xs font-medium text-slate-600 block mb-1">
        {label}
        {required && <span className="text-red-500"> *</span>}
      </label>
      {children}
    </div>
  );
}