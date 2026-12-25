import type { OrderStatus, ProductStatus, VerificationStatus } from "@/lib/types";

const COLORS: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-900 border-amber-200",
  CONFIRMED: "bg-blue-100 text-blue-900 border-blue-200",
  OUT_FOR_DELIVERY: "bg-indigo-100 text-indigo-900 border-indigo-200",
  READY_FOR_PICKUP: "bg-purple-100 text-purple-900 border-purple-200",
  COMPLETED: "bg-emerald-100 text-emerald-900 border-emerald-200",
  CANCELLED: "bg-rose-100 text-rose-900 border-rose-200",
  VERIFIED: "bg-emerald-100 text-emerald-900 border-emerald-200",
  REJECTED: "bg-rose-100 text-rose-900 border-rose-200",
  ACTIVE: "bg-emerald-100 text-emerald-900 border-emerald-200",
  DRAFT: "bg-stone-100 text-stone-700 border-stone-200",
  OUT_OF_STOCK: "bg-orange-100 text-orange-900 border-orange-200",
  OPEN: "bg-amber-100 text-amber-900 border-amber-200",
  RESOLVED: "bg-emerald-100 text-emerald-900 border-emerald-200",
  DISMISSED: "bg-stone-100 text-stone-600 border-stone-200",
};

export function StatusBadge({
  status,
}: {
  status: OrderStatus | ProductStatus | VerificationStatus | string;
}) {
  const cls = COLORS[status] ?? "bg-stone-100 text-stone-700 border-stone-200";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-bold tracking-wide ${cls}`}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}
