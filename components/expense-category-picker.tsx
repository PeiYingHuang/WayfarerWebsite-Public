"use client";

import {
  Car,
  Hotel,
  UtensilsCrossed,
  ShoppingCart,
  ShoppingBag,
  MapPin,
  Shapes,
  type LucideIcon,
} from "lucide-react";
import { EXPENSE_CATEGORIES, type ExpenseCategoryValue } from "@/lib/expense-categories";

export function ExpenseCategoryIcon({ category }: { category: ExpenseCategoryValue }) {
  const iconByCategory: Record<ExpenseCategoryValue, LucideIcon> = {
    Transportation: Car,
    Accommodation: Hotel,
    FoodOrDrink: UtensilsCrossed,
    Groceries: ShoppingCart,
    Shopping: ShoppingBag,
    Attraction: MapPin,
    Other: Shapes,
  };
  const Icon = iconByCategory[category];
  return <Icon size={22} strokeWidth={1.8} />;
}

export function ExpenseCategoryPicker({
  value,
  onChange,
}: {
  value: ExpenseCategoryValue;
  onChange: (value: ExpenseCategoryValue) => void;
}) {
  return (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(120px, 1fr))", gap: "0.65rem", marginTop: "0.35rem" }}>
      {EXPENSE_CATEGORIES.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            aria-pressed={active}
            style={{
              display: "flex",
              alignItems: "center",
              gap: "0.6rem",
              width: "100%",
              padding: "0.6rem 0.65rem",
              borderRadius: "14px",
              border: active ? `1.5px solid ${option.color}` : "1px solid var(--border)",
              background: active ? option.background : "var(--surface, #fff)",
              color: "var(--ink)",
              boxShadow: active ? `0 0 0 3px ${option.background}` : "none",
              cursor: "pointer",
              textAlign: "left",
            }}
          >
            <span
              aria-hidden="true"
              style={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                width: "2.5rem",
                height: "2.5rem",
                borderRadius: "12px",
                background: option.background,
                color: option.color,
                flexShrink: 0,
              }}
            >
              <ExpenseCategoryIcon category={option.value} />
            </span>
            <span style={{ minWidth: 0 }}>
              <span style={{ display: "block", fontSize: "0.9rem", fontWeight: 600 }}>{option.label}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
