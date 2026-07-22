"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { apiClient } from "@/lib/apiClient";
import { Nav } from "@/components/Nav";

type ReportKey =
  | "sales"
  | "gst"
  | "purchases"
  | "profit"
  | "loss"
  | "inventory"
  | "dead-stock"
  | "top-selling"
  | "least-selling"
  | "employee-sales"
  | "payment-mode";

const REPORT_OPTIONS: { key: ReportKey; label: string; needsRange: boolean }[] = [
  { key: "sales", label: "Sales (Daily/Weekly/Monthly/Yearly)", needsRange: true },
  { key: "gst", label: "GST Report", needsRange: true },
  { key: "purchases", label: "Purchase Report", needsRange: true },
  { key: "profit", label: "Profit Report", needsRange: true },
  { key: "loss", label: "Loss Report", needsRange: true },
  { key: "inventory", label: "Inventory Report", needsRange: false },
  { key: "dead-stock", label: "Dead Stock Report", needsRange: false },
  { key: "top-selling", label: "Top Selling Products", needsRange: true },
  { key: "least-selling", label: "Least Selling Products", needsRange: true },
  { key: "employee-sales", label: "Employee Sales Report", needsRange: true },
  { key: "payment-mode", label: "Payment Mode Report", needsRange: true },
];

function toInputDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export default function ReportsPage() {
  const router = useRouter();
  const [report, setReport] = useState<ReportKey>("sales");
  const [period, setPeriod] = useState<"daily" | "weekly" | "monthly" | "yearly">("daily");
  const [from, setFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toInputDate(d);
  });
  const [to, setTo] = useState(() => toInputDate(new Date()));
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(false);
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
    }
  }, [router]);

  async function runReport() {
    setLoading(true);
    setError(null);
    try {
      const params: any = {};
      const opt = REPORT_OPTIONS.find((o) => o.key === report)!;
      if (opt.needsRange) {
        params.from = new Date(from).toISOString();
        params.to = new Date(to).toISOString();
      }
      if (report === "sales") params.period = period;

      const { data } = await apiClient.get(`/reports/${report}`, { params });
      setData(data);
    } catch (err: any) {
      setError(err?.response?.data?.error || "Failed to load report");
      setData(null);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [report]);

  const currentOption = REPORT_OPTIONS.find((o) => o.key === report)!;

  return (
    <div className="min-h-screen bg-slate-50">
      <Nav />
      <div className="max-w-6xl mx-auto p-6 space-y-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 flex flex-wrap items-end gap-4">
          <div>
            <label className="text-xs text-slate-500 block mb-1">Report</label>
            <select
              value={report}
              onChange={(e) => setReport(e.target.value as ReportKey)}
              className="border border-slate-300 rounded-md px-3 py-2 text-sm min-w-[260px]"
            >
              {REPORT_OPTIONS.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {report === "sales" && (
            <div>
              <label className="text-xs text-slate-500 block mb-1">Bucket</label>
              <select
                value={period}
                onChange={(e) => setPeriod(e.target.value as any)}
                className="border border-slate-300 rounded-md px-3 py-2 text-sm"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
            </div>
          )}

          {currentOption.needsRange && (
            <>
              <div>
                <label className="text-xs text-slate-500 block mb-1">From</label>
                <input
                  type="date"
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                  className="border border-slate-300 rounded-md px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-xs text-slate-500 block mb-1">To</label>
                <input
                  type="date"
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                  className="border border-slate-300 rounded-md px-3 py-2 text-sm"
                />
              </div>
            </>
          )}

          <button
            onClick={runReport}
            className="bg-slate-900 text-white text-sm px-4 py-2 rounded-md"
          >
            Run
          </button>
        </div>

        {error && <div className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md p-3">{error}</div>}
        {loading && <div className="text-sm text-slate-400">Loading...</div>}

        {data && !loading && <ReportView report={report} data={data} />}
      </div>
    </div>
  );
}

function ReportView({ report, data }: { report: ReportKey; data: any }) {
  switch (report) {
    case "sales":
      return (
        <TableCard
          rows={data}
          columns={[
            { key: "period", label: "Period", format: (v: string) => new Date(v).toLocaleDateString("en-IN") },
            { key: "invoiceCount", label: "Bills" },
            { key: "totalSales", label: "Total Sales", format: (v: number) => `₹${v.toFixed(2)}` },
          ]}
        />
      );

    case "gst":
      return (
        <div className="space-y-4">
          <SummaryCards
            items={[
              { label: "Total GST Collected", value: `₹${data.totalGstCollected.toFixed(2)}` },
              { label: "Invoices", value: String(data.invoiceCount) },
            ]}
          />
          <TableCard
            rows={data.breakdownByRate}
            columns={[
              { key: "gstPercent", label: "GST %", format: (v: number) => `${v}%` },
              { key: "taxableAmount", label: "Taxable Amount", format: (v: number) => `₹${v.toFixed(2)}` },
              { key: "gstAmount", label: "GST Amount", format: (v: number) => `₹${v.toFixed(2)}` },
              { key: "lineItemCount", label: "Line Items" },
            ]}
          />
        </div>
      );

    case "purchases":
      return (
        <div className="space-y-4">
          <SummaryCards
            items={[
              { label: "Total Purchase Value", value: `₹${data.totalPurchaseValue.toFixed(2)}` },
              { label: "Outstanding to Suppliers", value: `₹${data.totalOutstanding.toFixed(2)}` },
            ]}
          />
          <TableCard
            rows={data.purchases}
            columns={[
              { key: "billNumber", label: "Bill #" },
              { key: "supplier", label: "Supplier", format: (v: any) => v?.name },
              { key: "totalAmount", label: "Total", format: (v: number) => `₹${Number(v).toFixed(2)}` },
              { key: "paidAmount", label: "Paid", format: (v: number) => `₹${Number(v).toFixed(2)}` },
            ]}
          />
        </div>
      );

    case "profit":
      return (
        <div className="space-y-4">
          <SummaryCards
            items={[
              { label: "Revenue", value: `₹${data.totalRevenue.toFixed(2)}` },
              { label: "Cost", value: `₹${data.totalCost.toFixed(2)}` },
              { label: "Gross Profit", value: `₹${data.grossProfit.toFixed(2)}` },
              { label: "Margin", value: `${data.marginPercent.toFixed(1)}%` },
            ]}
          />
          <TableCard
            rows={data.byProduct}
            columns={[
              { key: "name", label: "Product" },
              { key: "unitsSold", label: "Units Sold" },
              { key: "revenue", label: "Revenue", format: (v: number) => `₹${v.toFixed(2)}` },
              { key: "profit", label: "Profit", format: (v: number) => `₹${v.toFixed(2)}` },
            ]}
          />
          <p className="text-xs text-slate-400">
            Note: profit uses each product's current purchase price as an approximation of cost at time of sale.
          </p>
        </div>
      );

    case "loss":
      return (
        <div className="space-y-4">
          <SummaryCards items={[{ label: "Total Loss Value", value: `₹${data.totalLossValue.toFixed(2)}` }]} />
          <TableCard
            rows={data.movements}
            columns={[
              { key: "product", label: "Product", format: (v: any) => v?.modelName },
              { key: "type", label: "Type" },
              { key: "quantity", label: "Qty" },
              { key: "reason", label: "Reason" },
            ]}
          />
        </div>
      );

    case "inventory":
      return (
        <div className="space-y-4">
          <SummaryCards
            items={[
              { label: "Total Units", value: String(data.totalUnits) },
              { label: "Cost Value", value: `₹${data.totalCostValue.toFixed(2)}` },
              { label: "Retail Value", value: `₹${data.totalRetailValue.toFixed(2)}` },
            ]}
          />
          <TableCard
            rows={data.products}
            columns={[
              { key: "modelName", label: "Product" },
              { key: "size", label: "Size" },
              { key: "quantity", label: "Qty" },
              { key: "sellingPrice", label: "Selling Price", format: (v: any) => `₹${Number(v).toFixed(2)}` },
            ]}
          />
        </div>
      );

    case "dead-stock":
      return (
        <div className="space-y-4">
          <SummaryCards
            items={[
              { label: `No sale in ${data.daysThreshold} days`, value: String(data.count) },
              { label: "Capital Tied Up", value: `₹${data.tiedUpValue.toFixed(2)}` },
            ]}
          />
          <TableCard
            rows={data.products}
            columns={[
              { key: "modelName", label: "Product" },
              { key: "size", label: "Size" },
              { key: "quantity", label: "Qty" },
              { key: "purchasePrice", label: "Cost", format: (v: any) => `₹${Number(v).toFixed(2)}` },
            ]}
          />
        </div>
      );

    case "top-selling":
    case "least-selling":
      return (
        <TableCard
          rows={data}
          columns={[
            { key: "product", label: "Product", format: (v: any) => v?.modelName || "Unknown" },
            { key: "unitsSold", label: "Units Sold" },
            { key: "revenue", label: "Revenue", format: (v: number) => `₹${v.toFixed(2)}` },
          ]}
        />
      );

    case "employee-sales":
      return (
        <TableCard
          rows={data}
          columns={[
            { key: "cashier", label: "Employee", format: (v: any) => v?.name || "Unknown" },
            { key: "invoiceCount", label: "Bills" },
            { key: "totalSales", label: "Total Sales", format: (v: number) => `₹${v.toFixed(2)}` },
          ]}
        />
      );

    case "payment-mode":
      return (
        <TableCard
          rows={data}
          columns={[
            { key: "paymentMode", label: "Payment Mode" },
            { key: "invoiceCount", label: "Bills" },
            { key: "totalAmount", label: "Total", format: (v: number) => `₹${v.toFixed(2)}` },
          ]}
        />
      );

    default:
      return null;
  }
}

function SummaryCards({ items }: { items: { label: string; value: string }[] }) {
  return (
    <div className="grid grid-cols-4 gap-4">
      {items.map((it) => (
        <div key={it.label} className="bg-white rounded-xl border border-slate-200 p-4">
          <div className="text-xs text-slate-500">{it.label}</div>
          <div className="text-lg font-semibold text-slate-900">{it.value}</div>
        </div>
      ))}
    </div>
  );
}

function TableCard({
  rows,
  columns,
}: {
  rows: any[];
  columns: { key: string; label: string; format?: (v: any) => string }[];
}) {
  if (!rows || rows.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-400 text-sm">
        No data for this range
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-slate-100 text-slate-600">
          <tr>
            {columns.map((c) => (
              <th key={c.key} className="text-left px-3 py-2">
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i} className="border-t border-slate-100">
              {columns.map((c) => (
                <td key={c.key} className="px-3 py-2">
                  {c.format ? c.format(row[c.key]) : String(row[c.key] ?? "")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
