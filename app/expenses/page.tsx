"use client";

import { AuthGuard } from "@/components/auth-guard";

export default function ExpensesPage() {
  return (
    <AuthGuard>
      <section>
        <h1 className="section-title">花費管理</h1>
        <p className="text-muted">即將推出。</p>
      </section>
    </AuthGuard>
  );
}
