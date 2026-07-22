"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { apiClient } from "@/lib/apiClient";
import { Nav } from "@/components/Nav";
import { AlertTriangle, Package, TrendingUp, Wallet } from "lucide-react";

interface DashboardData {
  todaySales: number;
  todayInvoiceCount: number;
  monthSales: number;
  monthInvoiceCount: number;
  totalProducts: number;
  totalInventoryRetailValue: number;
  totalInventoryCostValue: number;
  lowStockCount: number;
  lowStockProducts: any[];
  recentBills: any[];
  topSellingProducts: { product: any; unitsSold: number }[];
  pendingPurchasePaymentsCount: number;
}

interface SalesPoint {
  period: string;
  totalSales: number;
  invoiceCount: number;
}

interface PaymentPoint {
  paymentMode: string;
  totalAmount: number;
  invoiceCount: number;
}

const PIE_COLORS = ["#0f172a", "#334155", "#64748b", "#94a3b8", "#cbd5e1"];

function Card({ icon, label, value, sub }: { icon: React.ReactNode; label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 flex items-start gap-3">
      <div className="p-2 bg-slate-100 rounded-lg text-slate-600">{icon}</div>
      <div>
        <div className="text-xs text-slate-500">{label}</div>
        <div className="text-xl font-semibold text-slate-900">{value}</div>
        {sub && <div className="text-xs text-slate-400 mt-0.5">{sub}</div>}
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const [data, setData] = useState<DashboardData | null>(null);
  const [salesTrend, setSalesTrend] = useState<SalesPoint[]>([]);
  const [paymentDist, setPaymentDist] = useState<PaymentPoint[]>([]);
  const [error, setError] = useState<string | null>(null);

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

    Promise.all([
      apiClient.get<DashboardData>("/dashboard"),
      apiClient.get<SalesPoint[]>("/reports/sales", { params: { period: "daily" } }),
      apiClient.get<PaymentPoint[]>("/reports/payment-mode"),
    ])
      .then(([dash, sales, pay]) => {
        setData(dash.data);
        setSalesTrend(
          sales.data.map((s) => ({ ...s, period: new Date(s.period as any).toLocaleDateString("en-IN", { month: "short", day: "numeric" }) }))
        );
        setPaymentDist(pay.data);
      })
      .catch((err) => setError(err?.response?.data?.error || "Failed to load dashboard"));
  }, [router]);

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Nav />
        <div className="max-w-6xl mx-auto p-6 text-red-600">{error}</div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Nav />
        <div className="max-w-6xl mx-auto p-6 text-slate-400">Loading dashboard...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Nav />
      <div className="max-w-6xl mx-auto p-6 space-y-6">
        <div className="grid grid-cols-4 gap-4">
          <Card
            icon={<TrendingUp size={18} />}
            label="Today's Sales"
            value={`₹${data.todaySales.toFixed(0)}`}
            sub={`${data.todayInvoiceCount} bills`}
          />
          <Card
            icon={<Wallet size={18} />}
            label="This Month's Sales"
            value={`₹${data.monthSales.toFixed(0)}`}
            sub={`${data.monthInvoiceCount} bills`}
          />
          <Card
            icon={<Package size={18} />}
            label="Inventory Value"
            value={`₹${data.totalInventoryRetailValue.toFixed(0)}`}
            sub={`${data.totalProducts} products (retail value)`}
          />
          <Card
            icon={<AlertTriangle size={18} />}
            label="Low Stock Alerts"
            value={String(data.lowStockCount)}
            sub={`${data.pendingPurchasePaymentsCount} purchase bills pending payment`}
          />
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <h2 className="text-sm font-semibold text-slate-700 mb-3">Sales Trend (last 90 days, daily)</h2>
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={salesTrend}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="period" fontSize={11} />
                <YAxis fontSize={11} />
                <Tooltip formatter={(v: number) => `₹${v.toFixed(2)}`} />
                <Bar dataKey="totalSales" fill="#0f172a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <h2 className="text-sm font-semibold text-slate-700 mb-3">Payment Mode Distribution (30 days)</h2>
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Pie
                  data={paymentDist}
                  dataKey="totalAmount"
                  nameKey="paymentMode"
                  cx="50%"
                  cy="50%"
                  outerRadius={90}
                  label={(entry) => entry.paymentMode}
                >
                  {paymentDist.map((_, i) => (
                    <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip formatter={(v: number) => `₹${v.toFixed(2)}`} />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <h2 className="text-sm font-semibold text-slate-700 mb-3">Top Selling Products (this month)</h2>
            <table className="w-full text-sm">
              <tbody>
                {data.topSellingProducts.map((t, i) => (
                  <tr key={i} className="border-t border-slate-100">
                    <td className="py-2 text-slate-700">{t.product?.modelName || "Unknown"}</td>
                    <td className="py-2 text-right text-slate-500">{t.unitsSold} sold</td>
                  </tr>
                ))}
                {data.topSellingProducts.length === 0 && (
                  <tr>
                    <td className="py-4 text-slate-400 text-center" colSpan={2}>
                      No sales yet this month
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-4">
            <h2 className="text-sm font-semibold text-slate-700 mb-3">Low Stock Products</h2>
            <table className="w-full text-sm">
              <tbody>
                {data.lowStockProducts.slice(0, 8).map((p) => (
                  <tr key={p.id} className="border-t border-slate-100">
                    <td className="py-2 text-slate-700">
                      {p.modelName} ({p.size}/{p.color})
                    </td>
                    <td className="py-2 text-right text-red-600 font-medium">{p.quantity} left</td>
                  </tr>
                ))}
                {data.lowStockProducts.length === 0 && (
                  <tr>
                    <td className="py-4 text-slate-400 text-center" colSpan={2}>
                      All stock levels healthy
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4">
          <h2 className="text-sm font-semibold text-slate-700 mb-3">Recent Bills</h2>
          <table className="w-full text-sm">
            <thead className="text-slate-500">
              <tr>
                <th className="text-left py-1">Invoice #</th>
                <th className="text-left py-1">Cashier</th>
                <th className="text-left py-1">Payment</th>
                <th className="text-right py-1">Amount</th>
              </tr>
            </thead>
            <tbody>
              {data.recentBills.map((b) => (
                <tr key={b.id} className="border-t border-slate-100">
                  <td className="py-2">{b.invoiceNumber}</td>
                  <td className="py-2 text-slate-500">{b.cashier?.name}</td>
                  <td className="py-2 text-slate-500">{b.paymentMode}</td>
                  <td className="py-2 text-right font-medium">₹{Number(b.grandTotal).toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
