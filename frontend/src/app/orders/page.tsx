"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { CheckCircle2, Navigation, Star, XCircle } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { Order, OrderStatus } from "@/lib/types";
import { formatInr, getCropName } from "@/lib/utils";
import { StatusBadge } from "@/components/StatusBadge";
import { ReviewModal } from "@/components/ReviewModal";

export default function OrdersPage() {
  const t = useTranslations("orders");
  const { user, locale } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [reviewTarget, setReviewTarget] = useState<{ orderId: string; cropName: string } | null>(null);

  const load = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    try {
      const data = await apiFetch<Order[]>("/orders/mine");
      setOrders(data);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const updateStatus = async (orderId: string, status: OrderStatus) => {
    await apiFetch(`/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    await load();
  };

  if (!user) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-xs">
        <p className="font-bold text-stone-800">Please login to view your orders.</p>
        <Link href="/login" className="mt-4 inline-flex min-h-[46px] items-center rounded-xl bg-orange-600 px-5 text-sm font-bold text-white">
          Login
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold text-emerald-950">{t("title")}</h1>

      {loading ? (
        <div className="space-y-3">
          {[1, 2].map((n) => <div key={n} className="h-36 animate-pulse rounded-2xl bg-stone-200/70" />)}
        </div>
      ) : orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
          <p className="font-bold text-stone-800">{t("empty")}</p>
          <Link href="/" className="mt-4 inline-flex min-h-[46px] items-center rounded-xl bg-emerald-900 px-5 text-sm font-bold text-white">
            {t("browseBtn")}
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((order) => {
            const cropName = getCropName(order, locale);
            return (
              <div key={order.id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2.5">
                  <div>
                    <span className="text-xs font-bold text-stone-500">{order.orderNumber}</span>
                    <h2 className="text-lg font-extrabold text-stone-900">{cropName}</h2>
                    <p className="text-xs font-medium text-stone-600">
                      {order.farmName} · {order.orderTier} · {order.fulfillmentType.replace("_", " ")}
                    </p>
                  </div>
                  <div className="text-right">
                    <StatusBadge status={order.status} />
                    <div className="mt-1 text-xl font-extrabold text-emerald-950">
                      {formatInr(order.totalAmount)}
                    </div>
                    <div className="text-xs text-stone-500">
                      {order.quantity} {order.unit} × {formatInr(order.unitPrice)}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {order.directionsToFarmUrl && (
                    <a
                      href={order.directionsToFarmUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
                    >
                      <Navigation className="h-4 w-4" />
                      {t("farmDirections")}
                    </a>
                  )}

                  {(order.status === "OUT_FOR_DELIVERY" || order.status === "READY_FOR_PICKUP") && (
                    <button
                      type="button"
                      onClick={() => updateStatus(order.id, "COMPLETED")}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-900 px-3.5 text-xs font-bold text-white"
                    >
                      <CheckCircle2 className="h-4 w-4" />
                      {t("markCompleted")}
                    </button>
                  )}

                  {order.status === "PENDING" && (
                    <button
                      type="button"
                      onClick={() => updateStatus(order.id, "CANCELLED")}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 text-xs font-bold text-rose-800"
                    >
                      <XCircle className="h-4 w-4" />
                      {t("cancel")}
                    </button>
                  )}

                  {order.status === "COMPLETED" && !order.hasReview && (
                    <button
                      type="button"
                      onClick={() => setReviewTarget({ orderId: order.id, cropName })}
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-orange-600 px-3.5 text-xs font-bold text-white"
                    >
                      <Star className="h-4 w-4" />
                      {t("writeReview")}
                    </button>
                  )}

                  {order.hasReview && (
                    <span className="inline-flex min-h-[42px] items-center gap-1 px-2 text-xs font-bold text-emerald-700">
                      <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                      {t("reviewed")}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {reviewTarget && (
        <ReviewModal
          orderId={reviewTarget.orderId}
          cropName={reviewTarget.cropName}
          onClose={() => setReviewTarget(null)}
          onSubmitted={load}
        />
      )}
    </div>
  );
}
