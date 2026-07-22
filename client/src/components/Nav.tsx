"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { CurrentUser } from "@/types";

export function Nav() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);

  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (stored) setUser(JSON.parse(stored));
  }, []);

  function logout() {
    localStorage.removeItem("accessToken");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("user");
    router.push("/login");
  }

  const canSeeReports = user?.role === "OWNER" || user?.role === "MANAGER";

  const links = [
    { href: "/pos", label: "POS" },
    ...(canSeeReports
      ? [
          { href: "/products", label: "Products" },
          { href: "/dashboard", label: "Dashboard" },
          { href: "/reports", label: "Reports" },
        ]
      : []),
  ];

  return (
    <nav className="bg-slate-900 text-slate-200 px-6 py-3 flex items-center justify-between">
      <div className="flex items-center gap-6">
        <span className="font-semibold text-white">Lucky Shoe Store</span>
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
      <div className="flex items-center gap-3 text-sm">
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
