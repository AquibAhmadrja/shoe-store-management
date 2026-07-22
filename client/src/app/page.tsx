"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    if (!token) {
      router.replace("/login");
      return;
    }
    const stored = localStorage.getItem("user");
    const user = stored ? JSON.parse(stored) : null;
    router.replace(user?.role === "CASHIER" ? "/pos" : "/dashboard");
  }, [router]);

  return null;
}
