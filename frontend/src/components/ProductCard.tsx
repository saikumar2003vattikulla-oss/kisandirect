"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { BadgeCheck, MapPin, Star, Tag } from "lucide-react";
import type { AppLocale, Product } from "@/lib/types";
import { formatInr, getCropName } from "@/lib/utils";

const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=640&q=70";

export function ProductCard({
  product,
  locale,
}: {
  product: Product;
  locale: AppLocale;
}) {
  const t = useTranslations("home");
  const cropName = getCropName(product, locale);
  const img = product.imageUrls?.[0] || FALLBACK_IMG;

  return (
    <Link
      href={`/products/${product.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200/90 bg-white shadow-xs transition hover:-translate-y-0.5 hover:border-emerald-700/40 hover:shadow-md"
    >
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100">
        <img
          src={img}
          alt={cropName}
          loading="lazy"
          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
        />
        {product.distanceKm != null && (
          <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-bold text-emerald-950 shadow-sm backdrop-blur-xs">
            <MapPin className="h-3.5 w-3.5 text-orange-600" />
            {t("kmAway", { km: product.distanceKm })}
          </span>
        )}
        {product.wholesalePrice != null && (
          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-orange-600 px-2.5 py-1 text-xs font-bold text-white shadow-sm">
            <Tag className="h-3 w-3" />
            {t("wholesaleAvailable")}
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col p-3.5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="line-clamp-1 text-base font-bold text-stone-900">
            {cropName}
          </h3>
          {product.farmerRating > 0 && (
            <span className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-amber-50 px-1.5 py-0.5 text-xs font-bold text-amber-800">
              <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
              {Number(product.farmerRating).toFixed(1)}
            </span>
          )}
        </div>

        <p className="mt-0.5 flex items-center gap-1 text-xs font-medium text-stone-600">
          {product.farmerVerificationStatus === "VERIFIED" && (
            <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
          )}
          <span className="truncate">
            {product.farmName} · {product.village || product.district}
          </span>
        </p>

        <div className="mt-auto flex items-end justify-between border-t border-stone-100 pt-3">
          <div>
            <div className="text-xl font-extrabold text-emerald-950">
              {formatInr(product.retailPrice)}
              <span className="text-xs font-semibold text-stone-500">
                {" "}
                / {product.unit}
              </span>
            </div>
            {product.wholesalePrice != null && (
              <div className="text-[11px] font-semibold text-orange-700">
                Bulk: {formatInr(product.wholesalePrice)} (MOQ {product.wholesaleMoq})
              </div>
            )}
          </div>
          <span className="rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-bold text-emerald-900">
            {t("inStock", { qty: product.availableQuantity, unit: product.unit })}
          </span>
        </div>
      </div>
    </Link>
  );
}
