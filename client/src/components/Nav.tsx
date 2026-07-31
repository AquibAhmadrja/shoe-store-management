"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { apiClient } from "@/lib/apiClient";
import type { CurrentUser } from "@/types";

interface Notification {
  id: string;
  type: "OUT_OF_STOCK" | "LOW_STOCK" | "NEW_STOCK" | "DAILY_SUMMARY";
  severity: "critical" | "warning" | "info";
  title: string;
  message: string;
  createdAt: string;
}

const SEVERITY_DOT: Record<string, string> = {
  critical: "bg-red-500",
  warning: "bg-amber-500",
  info: "bg-sky-500",
};

export function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showPanel, setShowPanel] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (stored) setUser(JSON.parse(stored));
  }, []);

  const canSeeReports = user?.role === "OWNER" || user?.role === "MANAGER";
  const isOwner = user?.role === "OWNER";

  useEffect(() => {
    if (!canSeeReports) return;

    let cancelled = false;
    async function poll() {
      try {
        const { data } = await apiClient.get<{ notifications: Notification[] }>("/notifications");
        if (!cancelled) setNotifications(data.notifications);
      } catch {
        // Silent — the bell just won't update this cycle, no need to interrupt the page.
      }
    }
    poll();
    const interval = setInterval(poll, 60000); // refresh every 60s
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [canSeeReports]);

  function logout() {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("user");
    router.push("/login");
  }

  const links = [
    { href: "/pos", label: "POS" },
    ...(canSeeReports
      ? [
          { href: "/products", label: "Products" },
          { href: "/purchases", label: "Purchases" },
          { href: "/dashboard", label: "Dashboard" },
          { href: "/reports", label: "Reports" },
        ]
      : []),
    ...(isOwner ? [{ href: "/users", label: "Employees" }] : []),
  ];

  const urgentCount = notifications.filter((n) => n.severity === "critical" || n.severity === "warning").length;

  return (
    <nav className="bg-slate-900 text-slate-200 px-6 py-3 flex items-center justify-between relative">
      <div className="flex items-center gap-6">
        <span className="font-semibold text-white">Shoe Store</span>
        {links.map((l) => (
          <Link
            key={l.href}
            href={l.href}
            className={`text-sm ${pathname === l.href ? "text-white font-medium" : "text-slate-400 hover:text-white"}`}
          >
            {l.label}
          </Link>
        ))}
      </div>
      <div className="flex items-center gap-4 text-sm">
        {canSeeReports && (
          <div className="relative">
            <button onClick={() => setShowPanel((v) => !v)} className="relative text-slate-400 hover:text-white">
              <Bell size={18} />
              {urgentCount > 0 && (
                <span className="absolute -top-1.5 -right-1.5 bg-red-500 text-white text-[10px] leading-none rounded-full w-4 h-4 flex items-center justify-center">
                  {urgentCount > 9 ? "9+" : urgentCount}
                </span>
              )}
            </button>

            {showPanel && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setShowPanel(false)} />
                <div className="absolute right-0 mt-3 w-96 bg-white text-slate-800 rounded-xl shadow-lg border border-slate-200 z-50 max-h-[28rem] overflow-y-auto">
                  <div className="p-3 border-b border-slate-100 font-semibold text-sm">Notifications</div>
                  {notifications.length === 0 && (
                    <div className="p-4 text-sm text-slate-400 text-center">All clear — nothing needs attention.</div>
                  )}
                  {notifications.map((n) => (
                    <div key={n.id} className="p-3 border-b border-slate-100 last:border-0 flex gap-2">
                      <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${SEVERITY_DOT[n.severity]}`} />
                      <div>
                        <div className="text-sm font-medium text-slate-800">{n.title}</div>
                        <div className="text-xs text-slate-500">{n.message}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {user && (
          <span className="text-slate-400">
            {user.name} · <span className="uppercase text-xs">{user.role}</span>
          </span>
        )}
        <button onClick={logout} className="text-slate-400 hover:text-white">
          Logout
        </button>
      </div>
    </nav>
  );
}