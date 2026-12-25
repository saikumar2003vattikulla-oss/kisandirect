import type { AppLocale, Product } from "./types";

export const CITY_PRESETS = [
  { label: "Hyderabad (Telangana)", lat: 17.385, lng: 78.4867 },
  { label: "Medchal (Telangana)", lat: 17.6297, lng: 78.4814 },
  { label: "Warangal (Telangana)", lat: 17.9689, lng: 79.5941 },
  { label: "Vijayawada (AP)", lat: 16.5062, lng: 80.648 },
  { label: "Guntur / Tenali (AP)", lat: 16.2428, lng: 80.64 },
  { label: "Kurnool (AP)", lat: 15.8281, lng: 78.0373 },
] as const;

export function formatInr(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: amount % 1 === 0 ? 0 : 2,
  }).format(amount);
}

export function getCropName(
  item: Pick<Product, "cropNameEn" | "cropNameTe" | "cropNameTa">,
  locale: AppLocale
): string {
  if (locale === "te" && item.cropNameTe) return item.cropNameTe;
  if (locale === "ta" && item.cropNameTa) return item.cropNameTa;
  return item.cropNameEn;
}

export function buildDirectionsUrl(lat?: number | null, lng?: number | null): string | null {
  if (lat == null || lng == null) return null;
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}
