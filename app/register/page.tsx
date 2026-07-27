"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "@/components/app-provider";
import { registerWithEmail } from "@/lib/api/auth";

export default function RegisterPage() {
  const router = useRouter();
  const { setSession } = useApp();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const openRegister = false;

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const result = await registerWithEmail({
        name,
        email,
        password,
      });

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
      setError(err instanceof Error ? err.message : "註冊失敗");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <p className="brand">Wayfarer</p>
        <p className="subtitle">You were born to travel.</p>
        <h1 className="section-title">建立帳號</h1>
        {openRegister ? 
        <form onSubmit={onSubmit} className="list">
          <div>
            <label className="label" htmlFor="displayName">
              暱稱
            </label>
            <input
              id="displayName"
              className="input"
              placeholder="你的名字"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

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
              placeholder="至少 6 個字元"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={6}
              required
            />
          </div>

          {error ? <p className="warn">{error}</p> : null}

          <button className="cta-btn" type="submit" disabled={loading} style={{ width: "100%" }}>
            {loading ? "註冊中..." : "建立新帳號"}
          </button>
        </form>
        : (
            <p className="warn">
              目前暫停註冊新帳號，請使用現有帳號登入。
            </p>
          )}

        <p className="auth-footer">
          已有帳號？
          <Link href="/login">前往登入</Link>
        </p>
      </div>
    </div>
  );
}
