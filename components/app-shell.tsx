"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useApp } from "@/components/app-provider";

export function AppShell({ children }: { children: React.ReactNode }) {
  const { session, logout, ready } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileUserMenuOpen, setMobileUserMenuOpen] = useState(false);
  const [logoutError, setLogoutError] = useState("");

  const isHome = pathname === "/";
  const isAuthPage = pathname.startsWith("/login") || pathname.startsWith("/register");

  if (!ready) {
    return <div className="page-wrap">載入中...</div>;
  }

  if (isAuthPage || isHome) {
    return <>{children}</>;
  }

  const handleLogout = async () => {
    setLogoutError("");
    try {
      await logout();
      router.push("/login");
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : "登出失敗");
    }
  };

  return (
    <div className="page-wrap">
      {logoutError ? <p className="warn" role="alert">{logoutError}</p> : null}
      <header className="topbar">
        <div>
          <p className="brand">Wayfarer</p>
          <p className="subtitle">Born to Travel. Built to Explore.</p>
        </div>

        {/* Desktop: session block */}
        <div className="session-block desktop-only">
          {session ? (
            <div style={{ position: "relative" }}>
              <button
                type="button"
                className="ghost-btn"
                onClick={() => setUserMenuOpen(!userMenuOpen)}
                style={{ display: "flex", alignItems: "center", gap: "0.3rem" }}
              >
                <p className="session-user">{session.traveller.name}</p>
                <span style={{ fontSize: "0.8rem" }}>▼</span>
              </button>
              {userMenuOpen && (
                <div
                  style={{
                    position: "absolute",
                    top: "100%",
                    right: 0,
                    marginTop: "0.5rem",
                    backgroundColor: "var(--bg-card)",
                    border: "1px solid var(--border-color)",
                    borderRadius: "0.375rem",
                    minWidth: "160px",
                    zIndex: 1000,
                    boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                  }}
                >
                  <Link
                    href="/profile"
                    className="ghost-btn"
                    style={{
                      display: "block",
                      padding: "0.6rem 1rem",
                      textAlign: "left",
                      borderRadius: 0,
                      border: "none",
                      width: "100%",
                      textDecoration: "none",
                      color: "inherit",
                      fontSize: "0.9rem",
                    }}
                    onClick={() => setUserMenuOpen(false)}
                  >
                    ⚙️ 設定
                  </Link>
                  <button
                    type="button"
                    className="ghost-btn"
                    style={{
                      display: "block",
                      padding: "0.6rem 1rem",
                      textAlign: "left",
                      borderRadius: 0,
                      border: "none",
                      width: "100%",
                      backgroundColor: "transparent",
                      fontSize: "0.9rem",
                      color: "var(--danger)",
                      borderTop: "1px solid var(--border-color)",
                    }}
                    onClick={() => {
                      setUserMenuOpen(false);
                      handleLogout();
                    }}
                  >
                    🚪 登出
                  </button>
                </div>
              )}
            </div>
          ) : (
            <Link className="ghost-btn" href="/login">
              登入
            </Link>
          )}
        </div>

        {/* Mobile: hamburger button */}
        <button
          type="button"
          className="hamburger mobile-only"
          aria-label={menuOpen ? "關閉選單" : "開啟選單"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((prev) => !prev)}
        >
          <span className={`hamburger-bar ${menuOpen ? "open" : ""}`} />
          <span className={`hamburger-bar ${menuOpen ? "open" : ""}`} />
          <span className={`hamburger-bar ${menuOpen ? "open" : ""}`} />
        </button>
      </header>

      {/* Mobile drawer */}
      {menuOpen && (
        <div className="mobile-drawer" onClick={() => setMenuOpen(false)}>
          <nav className="mobile-menu" onClick={(e) => e.stopPropagation()}>
            {session && (
              <div style={{ marginBottom: "0.5rem" }}>
                <button
                  type="button"
                  style={{
                    display: "block",
                    width: "100%",
                    padding: "0.75rem 1rem",
                    textAlign: "left",
                    backgroundColor: "var(--bg-card-hover)",
                    border: "none",
                    borderRadius: "0.375rem",
                    cursor: "pointer",
                    fontSize: "0.9rem",
                    fontWeight: 500,
                    marginBottom: "0.5rem",
                  }}
                  onClick={() => setMobileUserMenuOpen(!mobileUserMenuOpen)}
                >
                  👤 {session.traveller.name}
                  <span style={{ marginLeft: "0.5rem", fontSize: "0.75rem" }}>
                    {mobileUserMenuOpen ? "▲" : "▼"}
                  </span>
                </button>
                {mobileUserMenuOpen && (
                  <div style={{ paddingLeft: "1rem", borderLeft: "2px solid var(--border-color)" }}>
                    <Link
                      href="/profile"
                      className="mobile-menu-item"
                      style={{ display: "block", padding: "0.5rem 0", textDecoration: "none", color: "inherit" }}
                      onClick={() => {
                        setMenuOpen(false);
                        setMobileUserMenuOpen(false);
                      }}
                    >
                      ⚙️ 設定
                    </Link>
                    <button
                      type="button"
                      className="mobile-menu-item mobile-menu-logout"
                      style={{
                        display: "block",
                        width: "100%",
                        textAlign: "left",
                        padding: "0.5rem 0",
                        marginTop: "0.5rem",
                        backgroundColor: "transparent",
                        border: "none",
                        cursor: "pointer",
                      }}
                      onClick={() => {
                        setMenuOpen(false);
                        setMobileUserMenuOpen(false);
                        handleLogout();
                      }}
                    >
                      🚪 登出
                    </button>
                  </div>
                )}
              </div>
            )}
            {!session && (
              <Link href="/login" className="mobile-menu-item" onClick={() => setMenuOpen(false)}>
                登入
              </Link>
            )}
          </nav>
        </div>
      )}

      <main className="content-card">{children}</main>
    </div>
  );
}
