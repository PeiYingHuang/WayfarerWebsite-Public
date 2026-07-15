"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useApp } from "@/components/app-provider";
import { useApi } from "@/lib/use-api";
import Link from "next/link";

export default function ProfilePage() {
  const { session, setSession } = useApp();
  const api = useApi();
  const router = useRouter();
  const initializedRef = useRef(false);

  const [displayName, setDisplayName] = useState(session?.traveller.name ?? "");
  const [profileMessage, setProfileMessage] = useState("");
  const [profileError, setProfileError] = useState("");
  const [passwordMessage, setPasswordMessage] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [busyProfile, setBusyProfile] = useState(false);
  const [busyPassword, setBusyPassword] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    if (!session) {
      router.replace("/login");
      return;
    }

    if (initializedRef.current) {
      return;
    }
    initializedRef.current = true;

    setDisplayName(session.traveller.name);

    api.getMyProfile()
      .then((result) => {
        setDisplayName(result.data.name || session.traveller.name);
      })
      .catch(() => {
        // 忽略額外錯誤，頁面仍可編輯名稱
      });
  }, [session, router, api]);

  if (!session) {
    return null;
  }

  const handleUpdateProfile = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!session) return;

    setProfileError("");
    setProfileMessage("");

    const nextName = displayName.trim();
    if (!nextName) {
      setProfileError("姓名不能為空");
      return;
    }

    setBusyProfile(true);
    try {
      await api.updateMyProfile({ displayName: nextName });
      setSession({
        ...session,
        traveller: {
          ...session.traveller,
          name: nextName,
        },
      });
      setProfileMessage("姓名已更新。");
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "更新姓名失敗。");
    } finally {
      setBusyProfile(false);
    }
  };

  const handleChangePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordError("");
    setPasswordMessage("");

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("請填寫所有欄位。");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("新密碼至少要 8 個字元。");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("新密碼與確認密碼不一致。");
      return;
    }

    setBusyPassword(true);
    try {
      await api.changeMyPassword({ currentPassword, newPassword });
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordMessage("密碼已更新。");
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : "更新密碼失敗。");
    } finally {
      setBusyPassword(false);
    }
  };

  return (
    <div className="section-page">
      <div className="flex justify-between items-center mb-4">
        <h1 className="section-title">帳號設定</h1>
        <Link
          href="/dashboard"
          className="ghost-btn"
          style={{ fontSize: "0.85rem", padding: "0.3rem 0.75rem" }}
        >
          ← 回到旅程總覽
        </Link>
      </div>

      <div className="panel">
        <h2>個人資料</h2>
        <form onSubmit={handleUpdateProfile} className="list">
          <div>
            <label className="label" htmlFor="profile-name">
              姓名
            </label>
            <input
              id="profile-name"
              className="input"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              required
            />
          </div>

          {profileError ? <p className="warn mt">{profileError}</p> : null}
          {profileMessage ? <p className="ok mt">{profileMessage}</p> : null}

          <button className="cta-btn" type="submit" disabled={busyProfile}>
            {busyProfile ? "儲存中..." : "儲存姓名"}
          </button>
        </form>
      </div>

      <div className="panel mt">
        <h2>修改密碼</h2>
        <form onSubmit={handleChangePassword} className="list">
          <div>
            <label className="label" htmlFor="current-password">
              目前密碼
            </label>
            <input
              id="current-password"
              className="input"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="label" htmlFor="new-password">
              新密碼
            </label>
            <input
              id="new-password"
              className="input"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="label" htmlFor="confirm-password">
              確認新密碼
            </label>
            <input
              id="confirm-password"
              className="input"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
            />
          </div>

          {passwordError ? <p className="warn mt">{passwordError}</p> : null}
          {passwordMessage ? <p className="ok mt">{passwordMessage}</p> : null}

          <button className="cta-btn" type="submit" disabled={busyPassword}>
            {busyPassword ? "更新中..." : "更新密碼"}
          </button>
        </form>
      </div>
    </div>
  );
}
