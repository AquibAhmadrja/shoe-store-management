"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Trash2, Minus, Plus, Printer, ScanBarcode } from "lucide-react";
import { apiClient } from "@/lib/apiClient";
import { Nav } from "@/components/Nav";
import type { CartLine, CurrentUser, PaymentMode, Product } from "@/types";

export default function PosPage() {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);

  const [barcode, setBarcode] = useState("");
  const [scanError, setScanError] = useState<string | null>(null);
  const [cart, setCart] = useState<CartLine[]>([]);

  const [customerPhone, setCustomerPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [paymentMode, setPaymentMode] = useState<PaymentMode>("CASH");
  const [managerOverride, setManagerOverride] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [lastInvoiceId, setLastInvoiceId] = useState<string | null>(null);

  const scanInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (!stored) {
      router.push("/login");
      return;
    }
    setUser(JSON.parse(stored));
    scanInputRef.current?.focus();
  }, [router]);

  async function handleScan(e: React.FormEvent) {
    e.preventDefault();
    const code = barcode.trim();
    if (!code) return;
    setScanError(null);

    try {
      const { data: product } = await apiClient.get<Product>(`/products/barcode/${encodeURIComponent(code)}`);
      addToCart(product);
      setBarcode("");
    } catch (err: any) {
      setScanError(err?.response?.data?.error || "Product not found for this barcode");
    } finally {
      scanInputRef.current?.focus();
    }
  }

  function addToCart(product: Product) {
    setCart((prev) => {
      const existing = prev.find((l) => l.product.id === product.id);
      if (existing) {
        if (existing.quantity + 1 > product.quantity) {
          setScanError(`Only ${product.quantity} in stock for ${product.modelName}`);
          return prev;
        }
        return prev.map((l) =>
          l.product.id === product.id ? { ...l, quantity: l.quantity + 1 } : l
        );
      }
      if (product.quantity < 1) {
        setScanError(`${product.modelName} is out of stock`);
        return prev;
      }
      return [...prev, { product, quantity: 1, discountPercent: 0 }];
    });
  }

  function updateQuantity(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.product.id !== productId) return l;
          const newQty = l.quantity + delta;
          if (newQty > l.product.quantity) return l;
          return { ...l, quantity: newQty };
        })
        .filter((l) => l.quantity > 0)
    );
  }

  function updateDiscount(productId: string, value: number) {
    setCart((prev) =>
      prev.map((l) => (l.product.id === productId ? { ...l, discountPercent: value } : l))
    );
  }

  function removeLine(productId: string) {
    setCart((prev) => prev.filter((l) => l.product.id !== productId));
  }

  const subtotal = cart.reduce((sum, l) => sum + Number(l.product.sellingPrice) * l.quantity, 0);
  const discountTotal = cart.reduce(
    (sum, l) => sum + Number(l.product.sellingPrice) * l.quantity * (l.discountPercent / 100),
    0
  );
  const gstTotal = cart.reduce((sum, l) => {
    const taxable = Number(l.product.sellingPrice) * l.quantity * (1 - l.discountPercent / 100);
    return sum + taxable * (Number(l.product.gstPercent) / 100);
  }, 0);
  const grandTotal = subtotal - discountTotal + gstTotal;

  const hasOverLimitDiscount = cart.some(
    (l) => l.discountPercent > Number(l.product.maxDiscountPercent)
  );
  const canOverride = user?.role === "OWNER" || user?.role === "MANAGER";

  async function handleCheckout() {
    if (!cart.length) return;
    setCheckoutError(null);

    if (hasOverLimitDiscount && (!canOverride || !managerOverride)) {
      setCheckoutError(
        "One or more discounts exceed the authorized limit. A Manager or Owner must tick the override box to proceed."
      );
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await apiClient.post("/invoices", {
        items: cart.map((l) => ({
          productId: l.product.id,
          quantity: l.quantity,
          discountPercent: l.discountPercent,
        })),
        paymentMode,
        customerPhone: customerPhone || undefined,
        customerName: customerName || undefined,
        managerApprovalGiven: hasOverLimitDiscount ? managerOverride : undefined,
      });
      setLastInvoiceId(data.id);
      setCart([]);
      setCustomerPhone("");
      setCustomerName("");
      setManagerOverride(false);
    } catch (err: any) {
      setCheckoutError(err?.response?.data?.error || "Checkout failed");
    } finally {
      setSubmitting(false);
      scanInputRef.current?.focus();
    }
  }

  function printInvoice(id: string, format: "thermal58" | "thermal80" | "a4" = "thermal80") {
    const token = localStorage.getItem("accessToken");
    const base = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";
    // Open in a new tab; the browser will attach no auth header for a plain
    // link, so we fetch as a blob and open that instead.
    apiClient
      .get(`/invoices/${id}/pdf`, { params: { format }, responseType: "blob" })
      .then((res) => {
        const url = URL.createObjectURL(res.data);
        window.open(url, "_blank");
      });
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Nav />
      <div className="max-w-6xl mx-auto grid grid-cols-3 gap-6 p-6">
        {/* Left: scan + cart */}
        <div className="col-span-2 space-y-4">
          <form onSubmit={handleScan} className="bg-white rounded-xl border border-slate-200 p-4 flex gap-2">
            <ScanBarcode className="text-slate-400 mt-2" size={20} />
            <input
              ref={scanInputRef}
              value={barcode}
              onChange={(e) => setBarcode(e.target.value)}
              placeholder="Scan or type barcode, then press Enter"
              className="flex-1 border border-slate-300 rounded-md px-3 py-2 text-sm"
              autoFocus
            />
            <button type="submit" className="bg-slate-900 text-white text-sm px-4 rounded-md">
              Add
            </button>
          </form>
          {scanError && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-2">
              {scanError}
            </div>
          )}

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className="text-left px-3 py-2">Item</th>
                  <th className="text-center px-3 py-2">Qty</th>
                  <th className="text-right px-3 py-2">Price</th>
                  <th className="text-right px-3 py-2">Disc %</th>
                  <th className="text-right px-3 py-2">Line Total</th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody>
                {cart.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center text-slate-400 py-8">
                      Cart is empty — scan a product to begin
                    </td>
                  </tr>
                )}
                {cart.map((l) => {
                  const overLimit = l.discountPercent > Number(l.product.maxDiscountPercent);
                  const lineTaxable =
                    Number(l.product.sellingPrice) * l.quantity * (1 - l.discountPercent / 100);
                  const lineTotal = lineTaxable * (1 + Number(l.product.gstPercent) / 100);
                  return (
                    <tr key={l.product.id} className="border-t border-slate-100">
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-800">{l.product.modelName}</div>
                        <div className="text-xs text-slate-500">
                          {l.product.size} / {l.product.color}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="flex items-center justify-center gap-1">
                          <button onClick={() => updateQuantity(l.product.id, -1)} className="p-1 rounded hover:bg-slate-100">
                            <Minus size={14} />
                          </button>
                          <span className="w-6 text-center">{l.quantity}</span>
                          <button onClick={() => updateQuantity(l.product.id, 1)} className="p-1 rounded hover:bg-slate-100">
                            <Plus size={14} />
                          </button>
                        </div>
                      </td>
                      <td className="px-3 py-2 text-right">₹{Number(l.product.sellingPrice).toFixed(2)}</td>
                      <td className="px-3 py-2 text-right">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          value={l.discountPercent}
                          onChange={(e) => updateDiscount(l.product.id, Number(e.target.value))}
                          className={`w-16 text-right border rounded px-1 py-0.5 ${
                            overLimit ? "border-amber-400 bg-amber-50" : "border-slate-300"
                          }`}
                        />
                        {overLimit && <div className="text-[10px] text-amber-600">needs approval</div>}
                      </td>
                      <td className="px-3 py-2 text-right font-medium">₹{lineTotal.toFixed(2)}</td>
                      <td className="px-3 py-2 text-right">
                        <button onClick={() => removeLine(l.product.id)} className="text-slate-400 hover:text-red-600">
                          <Trash2 size={16} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: customer, payment, totals, checkout */}
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-700">Customer (optional)</h2>
            <input
              value={customerPhone}
              onChange={(e) => setCustomerPhone(e.target.value)}
              placeholder="Mobile number"
              className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
            />
            <input
              value={customerName}
              onChange={(e) => setCustomerName(e.target.value)}
              placeholder="Name"
              className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
            />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-3">
            <h2 className="text-sm font-semibold text-slate-700">Payment Mode</h2>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as PaymentMode)}
              className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm"
            >
              <option value="CASH">Cash</option>
              <option value="UPI">UPI</option>
              <option value="DEBIT_CARD">Debit Card</option>
              <option value="CREDIT_CARD">Credit Card</option>
              <option value="MIXED">Mixed</option>
            </select>
          </div>

          {hasOverLimitDiscount && canOverride && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 text-sm">
              <label className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={managerOverride}
                  onChange={(e) => setManagerOverride(e.target.checked)}
                  className="mt-1"
                />
                <span>
                  I am a Manager/Owner and I authorize the discount(s) above the
                  standard limit for this sale.
                </span>
              </label>
            </div>
          )}

          <div className="bg-white rounded-xl border border-slate-200 p-4 space-y-2 text-sm">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span>₹{subtotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Discount</span>
              <span>-₹{discountTotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>GST</span>
              <span>₹{gstTotal.toFixed(2)}</span>
            </div>
            <div className="flex justify-between text-base font-semibold text-slate-900 pt-2 border-t border-slate-200">
              <span>Grand Total</span>
              <span>₹{grandTotal.toFixed(2)}</span>
            </div>
          </div>

          {checkoutError && (
            <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-2">
              {checkoutError}
            </div>
          )}

          <button
            onClick={handleCheckout}
            disabled={!cart.length || submitting}
            className="w-full bg-slate-900 text-white text-sm font-medium py-3 rounded-md hover:bg-slate-800 disabled:opacity-50"
          >
            {submitting ? "Processing..." : `Charge ₹${grandTotal.toFixed(2)}`}
          </button>

          {lastInvoiceId && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 text-sm space-y-2">
              <div className="text-emerald-700 font-medium">Sale completed ✓</div>
              <div className="flex gap-2 flex-wrap">
                <button
                  onClick={() => printInvoice(lastInvoiceId, "thermal80")}
                  className="flex items-center gap-1 bg-white border border-slate-300 rounded-md px-3 py-1.5 text-xs"
                >
                  <Printer size={14} /> 80mm receipt
                </button>
                <button
                  onClick={() => printInvoice(lastInvoiceId, "thermal58")}
                  className="flex items-center gap-1 bg-white border border-slate-300 rounded-md px-3 py-1.5 text-xs"
                >
                  <Printer size={14} /> 58mm receipt
                </button>
                <button
                  onClick={() => printInvoice(lastInvoiceId, "a4")}
                  className="flex items-center gap-1 bg-white border border-slate-300 rounded-md px-3 py-1.5 text-xs"
                >
                  <Printer size={14} /> A4 invoice
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
