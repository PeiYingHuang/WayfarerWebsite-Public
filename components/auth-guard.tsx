"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/app-provider";

export function AuthGuard({ children }: { children: React.ReactNode }) {
  const { ready, session } = useApp();
  const router = useRouter();

  useEffect(() => {
    if (ready && !session) {
      router.replace("/login");
    }
  }, [ready, router, session]);

  if (!ready) {
    return <div>載入中...</div>;
  }

  if (!session) {
    return <div>跳轉到登入頁...</div>;
  }

  return <>{children}</>;
}
