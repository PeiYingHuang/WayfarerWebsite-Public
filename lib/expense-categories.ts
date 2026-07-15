export const EXPENSE_CATEGORIES = [
  { value: "Transportation", label: "交通", color: "#275efe", background: "#edf3ff" },
  { value: "Accommodation", label: "住宿", color: "#0f766e", background: "#e7fbf7" },
  { value: "FoodOrDrink", label: "餐飲", color: "#c2410c", background: "#fff2e8" },
  { value: "Groceries", label: "超市採購", color: "#4d7c0f", background: "#f1f9df" },
  { value: "Shopping", label: "購物", color: "#be185d", background: "#ffe8f2" },
  { value: "Attraction", label: "景點娛樂", color: "#7c3aed", background: "#f3ebff" },
  { value: "Other", label: "其他", color: "#475569", background: "#f1f5f9" },
] as const;

export type ExpenseCategoryValue = (typeof EXPENSE_CATEGORIES)[number]["value"];

export function isExpenseCategoryValue(category?: string | null): category is ExpenseCategoryValue {
  return EXPENSE_CATEGORIES.some((option) => option.value === category);
}

export function getExpenseCategoryMeta(category?: string | null) {
  if (!category) return null;
  return EXPENSE_CATEGORIES.find((option) => option.value === category) ?? null;
}

export function getCategoryLabel(category?: string | null): string {
  const normalizedCategory = category?.trim();
  if (!normalizedCategory) return "無";
  return EXPENSE_CATEGORIES.find((option) => option.value === normalizedCategory)?.label ?? "無";
}
