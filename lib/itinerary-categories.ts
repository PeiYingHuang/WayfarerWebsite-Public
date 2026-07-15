export const ITINERARY_CATEGORIES: { key: number; value: string; label: string; icon: string }[] = [
  { key: 0, value: "Other",        label: "其他", icon: "" },
  { key: 1, value: "Food",         label: "美食", icon: "🍽️" },
  { key: 2, value: "Attraction",   label: "景點", icon: "📸" },
  { key: 3, value: "Shopping",     label: "購物", icon: "🛍️" },
  { key: 4, value: "Museum",       label: "博物館", icon: "🏛️" },
  { key: 5, value: "Coffee",       label: "咖啡", icon: "☕" },
  { key: 6, value: "Entertainment",label: "娛樂", icon: "🎬" },
  { key: 7, value: "Supermarket",  label: "超市", icon: "🛒" },
  { key: 8, value: "Accommodation",label: "住宿", icon: "🏨" },
  { key: 9, value: "Airplane",     label: "飛機", icon: "✈️" },
  { key: 10, value: "Bus",         label: "公車", icon: "🚌" },
  { key: 11, value: "Metro",       label: "地鐵/捷運", icon: "🚇" },
  { key: 12, value: "Train",       label: "火車", icon: "🚆" },
  { key: 13, value: "Taxi",        label: "計程車", icon: "🚕" },
  { key: 14, value: "Car",         label: "汽車", icon: "🚗" },
] as const;
export const CATEGORY_MAP = Object.fromEntries(ITINERARY_CATEGORIES.map((c) => [c.key, c]));

export type ItineraryCategoryValue = (typeof ITINERARY_CATEGORIES)[number]["value"];

export function isItineraryCategoryValue(category?: string | null): category is ItineraryCategoryValue {
  return ITINERARY_CATEGORIES.some((option) => option.value === category);
}

export function getItineraryCategoryMeta(category?: string | null) {
  if (!category) return null;
  return ITINERARY_CATEGORIES.find((option) => option.value === category) ?? null;
}

export function getCategoryLabel(category?: string | null): string {
  const normalizedCategory = category?.trim();
  if (!normalizedCategory) return "無";
  return ITINERARY_CATEGORIES.find((option) => option.value === normalizedCategory)?.label ?? "無";
}
