"use client";

import { createPortal } from "react-dom";
import { useEffect, useState } from "react";

export function FloatingActionButton({
  onClick,
  label,
}: {
  onClick: () => void;
  label: string;
}) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;

  return createPortal(
    <div
      style={{
        display: "flex",
        justifyContent: "center",
        position: "fixed",
        bottom: "1.5rem",
        left: 0,
        right: 0,
        zIndex: 50,
        pointerEvents: "none",
      }}
    >
      <button
        type="button"
        className="cta-btn"
        onClick={onClick}
        aria-label={label}
        style={{
          borderRadius: "999px",
          width: "3rem",
          height: "3rem",
          padding: 0,
          fontSize: "1.35rem",
          lineHeight: 1,
          display: "inline-flex",
          alignItems: "center",
          justifyContent: "center",
          boxShadow: "0 10px 25px rgba(0,0,0,0.18)",
          pointerEvents: "auto",
        }}
      >
        +
      </button>
    </div>,
    document.body
  );
}