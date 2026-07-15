"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useApp } from "@/components/app-provider";
import { loginWithEmail } from "@/lib/api/auth";

export default function LoginPage() {
  const router = useRouter();
  const { session, setSession } = useApp();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (session) {
      router.replace("/dashboard");
    }
  }, [router, session]);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await loginWithEmail({ email, password });
      setSession({
        accessToken: result.data.accessToken,
        refreshToken: result.data.refreshToken,
        expiresAtUtc: result.data.expiresAtUtc,
        traveller: {
          id: result.data.travellerId,
          name: result.data.name,
        },
      });
      router.push("/dashboard");
    } catch (err) {
      setError(err instanceof Error ? err.message : "登入失敗");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <p className="brand">Wayfarer</p>
        <p className="subtitle">Travel makes us feel alive.</p>
        <h1 className="section-title">歡迎回來</h1>
        <form onSubmit={onSubmit} className="list">
          <div>
            <label className="label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              className="input"
              type="email"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="label" htmlFor="password">
              密碼
            </label>
            <input
              id="password"
              className="input"
              type="password"
              placeholder="請輸入密碼"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          {error ? <p className="warn">{error}</p> : null}

          <button className="cta-btn" type="submit" disabled={loading} style={{ width: "100%" }}>
            {loading ? "登入中..." : "登入"}
          </button>
        </form>

        <p className="auth-footer">
          還沒有帳號？
          <Link href="/register">前往註冊</Link>
        </p>
      </div>
    </div>
  );
}
