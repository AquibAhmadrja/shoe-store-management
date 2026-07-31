"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import { Nav } from "@/components/Nav";
import { Plus, Trash2, IndianRupee } from "lucide-react";

interface Supplier {
  id: string;
  name: string;
  outstandingBalance: string;
}
interface Product {
  id: string;
  modelName: string;
  size: string;
  color: string;
  barcode: string;
  purchasePrice: string;
}
interface POLine {
  product: Product;
  quantity: number;
  unitCost: number;
}
interface PurchaseOrderRow {
  id: string;
  billNumber?: string;
  totalAmount: string;
  paidAmount: string;
  createdAt: string;
  supplier: { id: string; name: string };
  items: { quantity: number; unitCost: string; product: { modelName: string; size: string; color: string } }[];
}

export default function PurchasesPage() {
  const router = useRouter();
  const [isOwner, setIsOwner] = useState(false);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderRow[]>([]);

  const [supplierId, setSupplierId] = useState("");
  const [billNumber, setBillNumber] = useState("");
  const [paidAmount, setPaidAmount] = useState("0");
  const [lines, setLines] = useState<POLine[]>([]);

  const [showNewSupplier, setShowNewSupplier] = useState(false);
  const [newSupplierName, setNewSupplierName] = useState("");
  const [newSupplierPhone, setNewSupplierPhone] = useState("");

  const [productSearch, setProductSearch] = useState("");
  const [productResults, setProductResults] = useState<Product[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [paymentTarget, setPaymentTarget] = useState<PurchaseOrderRow | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");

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
    loadSuppliers();
    loadPurchaseOrders();
  }, [router]);

  async function loadSuppliers() {
    const { data } = await apiClient.get<Supplier[]>("/catalog/suppliers");
    setSuppliers(data);
  }

  async function loadPurchaseOrders() {
    const { data } = await apiClient.get<{ items: PurchaseOrderRow[] }>("/purchases", { params: { pageSize: 30 } });
    setPurchaseOrders(data.items);
  }

  async function addSupplier() {
    if (!newSupplierName.trim()) return;
    const { data } = await apiClient.post<Supplier>("/catalog/suppliers", {
      name: newSupplierName.trim(),
      phone: newSupplierPhone || undefined,
    });
    setSuppliers((prev) => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
    setSupplierId(data.id);
    setNewSupplierName("");
    setNewSupplierPhone("");
    setShowNewSupplier(false);
  }

  async function searchProducts() {
    if (!productSearch.trim()) return;
    const { data } = await apiClient.get<{ items: Product[] }>("/products", {
      params: { search: productSearch.trim(), pageSize: 10 },
    });
    setProductResults(data.items);
  }

  function addLine(product: Product) {
    setLines((prev) => {
      if (prev.some((l) => l.product.id === product.id)) return prev;
      return [...prev, { product, quantity: 1, unitCost: Number(product.purchasePrice) }];
    });
    setProductSearch("");
    setProductResults([]);
  }

  function updateLine(productId: string, field: "quantity" | "unitCost", value: number) {
    setLines((prev) => prev.map((l) => (l.product.id === productId ? { ...l, [field]: value } : l)));
  }

  function removeLine(productId: string) {
    setLines((prev) => prev.filter((l) => l.product.id !== productId));
  }

  const totalAmount = lines.reduce((sum, l) => sum + l.quantity * l.unitCost, 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    if (!supplierId) {
      setError("Select a supplier first.");
      return;
    }
    if (!lines.length) {
      setError("Add at least one product to this purchase order.");
      return;
    }

    setSubmitting(true);
    try {
      await apiClient.post("/purchases", {
        supplierId,
        billNumber: billNumber || undefined,
        items: lines.map((l) => ({ productId: l.product.id, quantity: l.quantity, unitCost: l.unitCost })),
        paidAmount: Number(paidAmount) || 0,
      });
      setSuccess(`Purchase order recorded. Stock updated for ${lines.length} product(s).`);
      setLines([]);
      setBillNumber("");
      setPaidAmount("0");
      loadPurchaseOrders();
      loadSuppliers();
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to record purchase order");
    } finally {
      setSubmitting(false);
    }
  }

  async function submitPayment() {
    if (!paymentTarget || !paymentAmount || Number(paymentAmount) <= 0) return;
    try {
      await apiClient.post(`/purchases/${paymentTarget.id}/payment`, { amount: Number(paymentAmount) });
      setPaymentTarget(null);
      setPaymentAmount("");
      loadPurchaseOrders();
      loadSuppliers();
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to record payment");
    }
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Nav />
      <div className="max-w-5xl mx-auto p-6 space-y-6">
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-800">Record New Stock (Purchase Order)</h2>

          {error && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-2">{error}</div>}
          {success && (
            <div className="text-sm text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-md p-2">
              {success}
            </div>
          )}

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Supplier *</label>
              <div className="flex gap-1">
                <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="input">
                  <option value="">Select...</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <button type="button" onClick={() => setShowNewSupplier((v) => !v)} className="px-2 border border-slate-300 rounded-md">
                  <Plus size={14} />
                </button>
              </div>
              {showNewSupplier && (
                <div className="mt-1 space-y-1">
                  <input
                    value={newSupplierName}
                    onChange={(e) => setNewSupplierName(e.target.value)}
                    placeholder="Supplier name"
                    className="input"
                  />
                  <input
                    value={newSupplierPhone}
                    onChange={(e) => setNewSupplierPhone(e.target.value)}
                    placeholder="Phone (optional)"
                    className="input"
                  />
                  <button type="button" onClick={addSupplier} className="btn-dark px-3 py-1.5 w-full">
                    Add Supplier
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Supplier Bill # (optional)</label>
              <input value={billNumber} onChange={(e) => setBillNumber(e.target.value)} className="input" />
            </div>

            <div>
              <label className="text-xs font-medium text-slate-600 block mb-1">Paid Now (₹)</label>
              <input
                type="number"
                min={0}
                step="0.01"
                value={paidAmount}
                onChange={(e) => setPaidAmount(e.target.value)}
                className="input"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-slate-600 block mb-1">Add Products</label>
            <div className="flex gap-2">
              <input
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), searchProducts())}
                placeholder="Search by name, barcode, size, color..."
                className="input flex-1"
              />
              <button type="button" onClick={searchProducts} className="btn-dark px-4">
                Search
              </button>
            </div>
            {productResults.length > 0 && (
              <div className="border border-slate-200 rounded-md mt-1 max-h-48 overflow-y-auto">
                {productResults.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addLine(p)}
                    className="w-full text-left px-3 py-2 text-sm hover:bg-slate-50 border-b border-slate-100 last:border-0"
                  >
                    {p.modelName} ({p.size}/{p.color}) — {p.barcode}
                  </button>
                ))}
              </div>
            )}
          </div>

          {lines.length > 0 && (
            <div className="border border-slate-200 rounded-md overflow-hidden">
              <table className="w-full text-sm">
                <thead className="bg-slate-100 text-slate-600">
                  <tr>
                    <th className="text-left px-3 py-2">Product</th>
                    <th className="text-right px-3 py-2">Qty</th>
                    <th className="text-right px-3 py-2">Unit Cost (₹)</th>
                    <th className="text-right px-3 py-2">Line Total</th>
                    <th className="px-3 py-2"></th>
                  </tr>
                </thead>
                <tbody>
                  {lines.map((l) => (
                    <tr key={l.product.id} className="border-t border-slate-100">
                      <td className="px-3 py-2">
                        {l.product.modelName} ({l.product.size}/{l.product.color})
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={1}
                          value={l.quantity}
                          onChange={(e) => updateLine(l.product.id, "quantity", Number(e.target.value))}
                          className="w-16 text-right border border-slate-300 rounded px-1 py-0.5"
                        />
                      </td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={0}
                          step="0.01"
                          value={l.unitCost}
                          onChange={(e) => updateLine(l.product.id, "unitCost", Number(e.target.value))}
                          className="w-24 text-right border border-slate-300 rounded px-1 py-0.5"
                        />
                      </td>
                      <td className="px-3 py-2 text-right font-medium">₹{(l.quantity * l.unitCost).toFixed(2)}</td>
                      <td className="px-3 py-2 text-right">
                        <button type="button" onClick={() => removeLine(l.product.id)} className="text-slate-400 hover:text-red-600">
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="p-3 text-right font-semibold text-slate-800 bg-slate-50">
                Total: ₹{totalAmount.toFixed(2)}
              </div>
            </div>
          )}

          <button type="submit" disabled={submitting || !lines.length} className="btn-dark px-5 py-2.5 disabled:opacity-50">
            {submitting ? "Saving..." : "Record Purchase & Update Stock"}
          </button>
        </form>

        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="p-4 border-b border-slate-100">
            <h2 className="text-sm font-semibold text-slate-700">Purchase History</h2>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-100 text-slate-600">
              <tr>
                <th className="text-left px-3 py-2">Date</th>
                <th className="text-left px-3 py-2">Supplier</th>
                <th className="text-left px-3 py-2">Bill #</th>
                <th className="text-right px-3 py-2">Total</th>
                <th className="text-right px-3 py-2">Paid</th>
                <th className="text-right px-3 py-2">Outstanding</th>
                <th className="px-3 py-2"></th>
              </tr>
            </thead>
            <tbody>
              {purchaseOrders.map((po) => {
                const outstanding = Number(po.totalAmount) - Number(po.paidAmount);
                return (
                  <tr key={po.id} className="border-t border-slate-100">
                    <td className="px-3 py-2 text-slate-500">{new Date(po.createdAt).toLocaleDateString("en-IN")}</td>
                    <td className="px-3 py-2">{po.supplier.name}</td>
                    <td className="px-3 py-2 text-slate-500">{po.billNumber || "—"}</td>
                    <td className="px-3 py-2 text-right">₹{Number(po.totalAmount).toFixed(2)}</td>
                    <td className="px-3 py-2 text-right">₹{Number(po.paidAmount).toFixed(2)}</td>
                    <td className={`px-3 py-2 text-right ${outstanding > 0 ? "text-red-600 font-medium" : "text-slate-400"}`}>
                      ₹{outstanding.toFixed(2)}
                    </td>
                    <td className="px-3 py-2 text-right">
                      {outstanding > 0 && isOwner && (
                        <button
                          onClick={() => setPaymentTarget(po)}
                          className="flex items-center gap-1 text-xs border border-slate-300 rounded-md px-2 py-1 ml-auto"
                        >
                          <IndianRupee size={12} /> Pay
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {purchaseOrders.length === 0 && (
                <tr>
                  <td colSpan={7} className="text-center text-slate-400 py-8">
                    No purchase orders yet — record your first stock-in above
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {paymentTarget && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50" onClick={() => setPaymentTarget(null)}>
          <div className="bg-white rounded-xl p-6 max-w-sm w-full" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-semibold text-slate-800 mb-1">Record payment to {paymentTarget.supplier.name}</h3>
            <p className="text-xs text-slate-500 mb-3">
              Outstanding: ₹{(Number(paymentTarget.totalAmount) - Number(paymentTarget.paidAmount)).toFixed(2)}
            </p>
            <input
              type="number"
              min={0}
              step="0.01"
              value={paymentAmount}
              onChange={(e) => setPaymentAmount(e.target.value)}
              placeholder="Amount paid"
              className="input mb-3"
            />
            <div className="flex gap-2">
              <button onClick={submitPayment} className="flex-1 btn-dark py-2">
                Record Payment
              </button>
              <button onClick={() => setPaymentTarget(null)} className="flex-1 border border-slate-300 text-sm py-2 rounded-md">
                Cancel
              </button>
            </div>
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