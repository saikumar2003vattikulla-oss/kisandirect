"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  ArrowLeft,
  BadgeCheck,
  MapPin,
  Navigation,
  PhoneCall,
  Star,
  Store,
  Truck,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { FulfillmentType, OrderTier, Product, Review } from "@/lib/types";
import { formatInr, getCropName } from "@/lib/utils";

const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=900&q=70";

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const t = useTranslations("product");
  const router = useRouter();
  const { user, locale } = useAuth();

  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  const [tier, setTier] = useState<OrderTier>("RETAIL");
  const [fulfillment, setFulfillment] = useState<FulfillmentType>("DELIVERY");
  const [quantity, setQuantity] = useState(2);
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      try {
        const qs =
          user?.latitude != null && user?.longitude != null
            ? `?lat=${user.latitude}&lng=${user.longitude}`
            : "";
        const [p, r] = await Promise.all([
          apiFetch<Product>(`/products/${id}${qs}`),
          apiFetch<Review[]>(`/reviews/product/${id}`),
        ]);
        setProduct(p);
        setReviews(r);
        if (user?.address) setAddress(user.address);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Product not found");
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, user]);

  if (loading) {
    return <div className="h-96 animate-pulse rounded-3xl bg-stone-200/70" />;
  }

  if (!product) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-xs">
        <p className="font-bold text-stone-800">{error ?? "Listing not found"}</p>
        <Link href="/" className="mt-4 inline-block text-sm font-bold text-emerald-800 underline">
          {t("back")}
        </Link>
      </div>
    );
  }

  const cropName = getCropName(product, locale);
  const isRetailer = user?.role === "RETAILER";
  const hasWholesale = product.wholesalePrice != null && product.wholesaleMoq != null;
  const activeUnitPrice =
    tier === "WHOLESALE" && hasWholesale ? product.wholesalePrice! : product.retailPrice;
  const total = activeUnitPrice * (Number.isFinite(quantity) ? quantity : 0);

  const handleOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      router.push("/login");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await apiFetch("/orders", {
        method: "POST",
        body: JSON.stringify({
          productId: product.id,
          orderTier: tier,
          fulfillmentType: fulfillment,
          quantity,
          deliveryAddress: fulfillment === "DELIVERY" ? address : undefined,
          notes,
        }),
      });
      router.push("/orders");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not place order");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <Link
        href="/"
        className="inline-flex min-h-[40px] items-center gap-1.5 text-sm font-bold text-emerald-900 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" />
        {t("back")}
      </Link>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Image & Info */}
        <div className="space-y-4 lg:col-span-7">
          <div className="overflow-hidden rounded-3xl border border-stone-200 bg-white shadow-xs">
            <img
              src={product.imageUrls?.[0] || FALLBACK_IMG}
              alt={cropName}
              className="aspect-[16/10] w-full object-cover"
            />
            <div className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-900">
                    {product.category}
                  </span>
                  <h1 className="mt-2 text-2xl font-extrabold text-stone-900 sm:text-3xl">
                    {cropName}
                  </h1>
                  {locale !== "en" && (
                    <p className="text-sm font-medium text-stone-500">{product.cropNameEn}</p>
                  )}
                </div>
                <div className="rounded-xl bg-emerald-50 px-3 py-1.5 text-right">
                  <div className="text-xs font-semibold text-stone-600">{t("available")}</div>
                  <div className="text-lg font-extrabold text-emerald-950">
                    {product.availableQuantity} {product.unit}
                  </div>
                </div>
              </div>

              {product.description && (
                <p className="mt-3 text-sm leading-relaxed text-stone-700">
                  {product.description}
                </p>
              )}
            </div>
          </div>

          {/* Farmer Card + Google Maps */}
          <div className="flex flex-col justify-between gap-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:flex-row sm:items-center">
            <div>
              <p className="text-xs font-bold uppercase tracking-wide text-stone-500">
                {t("farmerCard")}
              </p>
              <h2 className="mt-1 flex items-center gap-1.5 text-lg font-extrabold text-stone-900">
                {product.farmName}
                {product.farmerVerificationStatus === "VERIFIED" && (
                  <BadgeCheck className="h-5 w-5 text-emerald-700" />
                )}
              </h2>
              <p className="text-sm text-stone-600">
                {product.farmerName} · {product.village}, {product.district}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs font-semibold text-stone-600">
                <span className="inline-flex items-center gap-1">
                  <Star className="h-4 w-4 fill-amber-400 text-amber-500" />
                  {Number(product.farmerRating).toFixed(1)} ({product.farmerReviewCount})
                </span>
                <span className="inline-flex items-center gap-1">
                  <PhoneCall className="h-3.5 w-3.5" />
                  {product.maskedFarmerPhone}
                </span>
                {product.distanceKm != null && (
                  <span className="inline-flex items-center gap-1 text-orange-700">
                    <MapPin className="h-3.5 w-3.5" />
                    {product.distanceKm} km away
                  </span>
                )}
              </div>
            </div>
            {product.farmDirectionsUrl && (
              <a
                href={product.farmDirectionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-emerald-900 px-4 text-sm font-bold text-white transition hover:bg-emerald-800"
              >
                <Navigation className="h-4 w-4" />
                {t("directions")}
              </a>
            )}
          </div>

          {/* Verified Reviews */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs">
            <h2 className="text-lg font-extrabold text-stone-900">{t("reviews")}</h2>
            {reviews.length === 0 ? (
              <p className="mt-2 text-sm text-stone-500">{t("noReviews")}</p>
            ) : (
              <div className="mt-3 space-y-3">
                {reviews.map((r) => (
                  <div key={r.id} className="rounded-xl bg-stone-50 p-3.5">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold text-stone-900">{r.buyerName}</span>
                      <span className="inline-flex items-center gap-0.5 text-xs font-bold text-amber-700">
                        <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                        {r.rating}.0
                      </span>
                    </div>
                    {r.comment && <p className="mt-1 text-sm text-stone-700">{r.comment}</p>}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: Order Box */}
        <div className="lg:col-span-5">
          <form
            onSubmit={handleOrder}
            className="sticky top-20 space-y-4 rounded-3xl border border-emerald-900/15 bg-white p-5 shadow-md"
          >
            {/* Retail vs Wholesale Toggle */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setTier("RETAIL");
                  setQuantity(2);
                }}
                className={`min-h-[68px] rounded-2xl border p-3 text-left transition ${
                  tier === "RETAIL"
                    ? "border-emerald-900 bg-emerald-50 ring-1 ring-emerald-900"
                    : "border-stone-200 bg-white"
                }`}
              >
                <div className="text-xs font-bold text-stone-600">{t("retail")}</div>
                <div className="text-xl font-extrabold text-emerald-950">
                  {formatInr(product.retailPrice)}
                  <span className="text-xs font-semibold">/{product.unit}</span>
                </div>
              </button>

              <button
                type="button"
                disabled={!hasWholesale || !isRetailer}
                onClick={() => {
                  setTier("WHOLESALE");
                  if (product.wholesaleMoq) setQuantity(Number(product.wholesaleMoq));
                }}
                className={`min-h-[68px] rounded-2xl border p-3 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                  tier === "WHOLESALE"
                    ? "border-orange-600 bg-orange-50 ring-1 ring-orange-600"
                    : "border-stone-200 bg-white"
                }`}
              >
                <div className="text-xs font-bold text-orange-700">{t("wholesale")}</div>
                {hasWholesale ? (
                  <>
                    <div className="text-xl font-extrabold text-orange-700">
                      {formatInr(product.wholesalePrice!)}
                      <span className="text-xs font-semibold">/{product.unit}</span>
                    </div>
                    <div className="text-[11px] font-medium text-stone-500">
                      {t("moq", { qty: product.wholesaleMoq!, unit: product.unit })}
                    </div>
                  </>
                ) : (
                  <div className="text-xs text-stone-400">N/A</div>
                )}
              </button>
            </div>
            {hasWholesale && !isRetailer && (
              <p className="text-xs font-medium text-orange-700">{t("retailerOnly")}</p>
            )}

            {/* Fulfillment */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-stone-600">
                {t("fulfillment")}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFulfillment("DELIVERY")}
                  className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border text-sm font-bold ${
                    fulfillment === "DELIVERY"
                      ? "border-emerald-900 bg-emerald-900 text-white"
                      : "border-stone-200 bg-stone-50 text-stone-700"
                  }`}
                >
                  <Truck className="h-4 w-4" />
                  {t("delivery")}
                </button>
                <button
                  type="button"
                  onClick={() => setFulfillment("FARM_PICKUP")}
                  className={`flex min-h-[48px] items-center justify-center gap-1.5 rounded-xl border text-sm font-bold ${
                    fulfillment === "FARM_PICKUP"
                      ? "border-emerald-900 bg-emerald-900 text-white"
                      : "border-stone-200 bg-stone-50 text-stone-700"
                  }`}
                >
                  <Store className="h-4 w-4" />
                  {t("pickup")}
                </button>
              </div>
            </div>

            {/* Quantity */}
            <div>
              <label className="mb-1 block text-sm font-bold text-stone-800">
                {t("quantity", { unit: product.unit })}
              </label>
              <input
                type="number"
                step="0.5"
                min={tier === "WHOLESALE" && product.wholesaleMoq ? product.wholesaleMoq : 0.5}
                max={product.availableQuantity}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                className="min-h-[48px] w-full rounded-xl border border-stone-300 px-3.5 text-lg font-bold focus:border-emerald-800 focus:outline-none"
              />
            </div>

            {fulfillment === "DELIVERY" && (
              <div>
                <label className="mb-1 block text-sm font-bold text-stone-800">
                  {t("address")}
                </label>
                <textarea
                  rows={2}
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Door no, street, landmark, city"
                  className="w-full rounded-xl border border-stone-300 p-3 text-sm focus:border-emerald-800 focus:outline-none"
                />
              </div>
            )}

            <div>
              <label className="mb-1 block text-sm font-bold text-stone-800">
                {t("notes")}
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Morning delivery preferred"
                className="min-h-[44px] w-full rounded-xl border border-stone-300 px-3 text-sm focus:border-emerald-800 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between border-t border-stone-200 pt-3">
              <span className="text-sm font-bold text-stone-600">{t("total")}</span>
              <span className="text-2xl font-extrabold text-emerald-950">
                {formatInr(total)}
              </span>
            </div>

            {error && (
              <div className="rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-800">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy || product.availableQuantity <= 0 || user?.role === "FARMER"}
              className="min-h-[54px] w-full rounded-2xl bg-orange-600 text-base font-extrabold text-white shadow-sm transition hover:bg-orange-700 disabled:opacity-60"
            >
              {!user ? t("loginToOrder") : busy ? "..." : t("placeOrder")}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
