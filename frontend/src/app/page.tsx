"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { MapPin, Navigation, RefreshCw, Search, SlidersHorizontal, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { PageResponse, Product, ProductCategory } from "@/lib/types";
import { CITY_PRESETS } from "@/lib/utils";
import { ProductCard } from "@/components/ProductCard";

const CATEGORIES: ("ALL" | ProductCategory)[] = [
  "ALL",
  "VEGETABLES",
  "PULSES",
  "GRAINS",
  "OTHERS",
];

function HomePageContent() {
  const t = useTranslations("home");
  const { locale, user } = useAuth();
  const searchParams = useSearchParams();

  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<"ALL" | ProductCategory>("ALL");
  const [radiusKm, setRadiusKm] = useState(50);
  const [sort, setSort] = useState("distance_asc");
  const [maxPrice, setMaxPrice] = useState<number | null>(null);
  const [coords, setCoords] = useState({ lat: 17.385, lng: 78.4867 });
  const [selectedCity, setSelectedCity] = useState<string>(CITY_PRESETS[0].label);

  const [data, setData] = useState<PageResponse<Product> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Sync filters when user clicks "Apply these filters to page" from AI Assistant
  useEffect(() => {
    const pq = searchParams.get("q");
    const pCat = searchParams.get("category") as ProductCategory | null;
    const pLat = searchParams.get("lat");
    const pLng = searchParams.get("lng");
    const pRadius = searchParams.get("radiusKm");
    const pSort = searchParams.get("sort");
    const pCity = searchParams.get("city");
    const pMax = searchParams.get("maxPrice");

    if (pq !== null || pCat !== null || pLat !== null || pRadius !== null || pSort !== null || pMax !== null) {
      setQuery(pq ?? "");
      setCategory(pCat && CATEGORIES.includes(pCat) ? pCat : "ALL");
      if (pLat && pLng) setCoords({ lat: Number(pLat), lng: Number(pLng) });
      if (pCity) setSelectedCity(pCity);
      setRadiusKm(pRadius ? Number(pRadius) : 500);
      if (pSort) setSort(pSort);
      setMaxPrice(pMax ? Number(pMax) : null);
    }
  }, [searchParams]);

  useEffect(() => {
    if (!searchParams.get("lat") && user?.latitude != null && user?.longitude != null) {
      setCoords({ lat: user.latitude, lng: user.longitude });
    }
  }, [user, searchParams]);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (category !== "ALL") params.set("category", category);
      params.set("lat", String(coords.lat));
      params.set("lng", String(coords.lng));
      if (radiusKm < 500) params.set("radiusKm", String(radiusKm));
      params.set("sort", sort);
      params.set("size", "24");

      const res = await apiFetch<PageResponse<Product>>(`/products?${params.toString()}`);
      if (maxPrice != null) {
        const filtered = res.content.filter((p) => Number(p.retailPrice) <= maxPrice);
        setData({ ...res, content: filtered, totalElements: filtered.length });
      } else {
        setData(res);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not reach backend API");
    } finally {
      setLoading(false);
    }
  }, [query, category, coords, radiusKm, sort, maxPrice]);

  useEffect(() => {
    const timer = setTimeout(fetchProducts, 200);
    return () => clearTimeout(timer);
  }, [fetchProducts]);

  const handleUseGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setCoords({
        lat: Number(pos.coords.latitude.toFixed(4)),
        lng: Number(pos.coords.longitude.toFixed(4)),
      });
      setSelectedCity("Current GPS Location");
    });
  };

  return (
    <div className="space-y-5">
      {/* Compact Hero */}
      <section className="overflow-hidden rounded-3xl bg-gradient-to-br from-emerald-950 via-emerald-900 to-emerald-800 p-5 text-white shadow-sm sm:p-7">
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
          {t("heroTitle")}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-emerald-100 sm:text-base">
          {t("heroSub")}
        </p>

        {/* Search Bar */}
        <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("searchPlaceholder")}
              className="min-h-[50px] w-full rounded-2xl bg-white pl-11 pr-4 text-sm font-medium text-stone-900 shadow-xs placeholder:text-stone-400 focus:outline-none focus:ring-2 focus:ring-orange-400"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={selectedCity}
              onChange={(e) => {
                const preset = CITY_PRESETS.find((c) => c.label === e.target.value);
                if (preset) {
                  setSelectedCity(preset.label);
                  setCoords({ lat: preset.lat, lng: preset.lng });
                }
              }}
              aria-label={t("locationLabel")}
              className="min-h-[50px] flex-1 rounded-2xl bg-white/15 px-3 text-sm font-semibold text-white backdrop-blur-xs focus:outline-none focus:ring-2 focus:ring-orange-400 sm:min-w-[190px]"
            >
              {CITY_PRESETS.map((c) => (
                <option key={c.label} value={c.label} className="text-stone-900">
                  {c.label}
                </option>
              ))}
              {selectedCity === "Current GPS Location" && (
                <option value="Current GPS Location" className="text-stone-900">
                  Current GPS Location
                </option>
              )}
            </select>
            <button
              type="button"
              onClick={handleUseGps}
              className="inline-flex min-h-[50px] items-center gap-1.5 rounded-2xl bg-orange-600 px-4 text-sm font-bold text-white shadow-xs transition hover:bg-orange-500"
              title={t("useGps")}
            >
              <Navigation className="h-4 w-4" />
              <span className="hidden sm:inline">{t("useGps")}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Filters Row */}
      <section className="rounded-2xl border border-stone-200/90 bg-white p-4 shadow-xs">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          {/* Distance Slider */}
          <div className="flex-1 md:max-w-sm">
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold text-stone-700">
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-4 w-4 text-orange-600" />
                {t("radiusLabel")}
              </span>
              <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-emerald-950">
                {radiusKm >= 500 ? t("anyDistance") : t("withinKm", { km: radiusKm })}
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={500}
              step={10}
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="w-full cursor-pointer"
            />
          </div>

          {/* Sort */}
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-stone-500" />
            <label htmlFor="sortSelect" className="text-xs font-bold text-stone-600">
              {t("sortLabel")}
            </label>
            <select
              id="sortSelect"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold text-stone-800 focus:border-emerald-700 focus:outline-none"
            >
              <option value="distance_asc">{t("sortDistance")}</option>
              <option value="price_asc">{t("sortPriceAsc")}</option>
              <option value="price_desc">{t("sortPriceDesc")}</option>
              <option value="rating_desc">{t("sortRating")}</option>
            </select>
          </div>
        </div>

        {/* Category Chips */}
        <div className="mt-4 flex flex-wrap items-center gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`min-h-[42px] shrink-0 rounded-full px-4 text-sm font-bold transition ${
                category === cat
                  ? "bg-emerald-900 text-white shadow-xs"
                  : "border border-stone-200 bg-stone-50 text-stone-700 hover:bg-emerald-50"
              }`}
            >
              {t(`categories.${cat}`)}
            </button>
          ))}
          {maxPrice != null && (
            <button
              type="button"
              onClick={() => setMaxPrice(null)}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1 rounded-full border border-orange-300 bg-orange-50 px-3.5 text-xs font-bold text-orange-800"
            >
              Max ₹{maxPrice}
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </section>

      {/* Error State */}
      {error && (
        <div className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-amber-950 sm:flex-row sm:items-center">
          <div>
            <p className="font-bold">Could not load live listings</p>
            <p className="text-sm text-amber-800">
              {error}. Ensure the backend API (`http://localhost:8080`) is running via `docker-compose up`.
            </p>
          </div>
          <button
            type="button"
            onClick={fetchProducts}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-amber-900 px-4 text-sm font-bold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            {t("retry")}
          </button>
        </div>
      )}

      {/* Results Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-72 animate-pulse rounded-2xl bg-stone-200/70" />
          ))}
        </div>
      ) : data && data.content.length > 0 ? (
        <>
          <div className="flex items-center justify-between text-xs font-semibold text-stone-600">
            <span>{data.totalElements} farm listings found</span>
            <span>
              {coords.lat.toFixed(2)}, {coords.lng.toFixed(2)}
            </span>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {data.content.map((item) => (
              <ProductCard key={item.id} product={item} locale={locale} />
            ))}
          </div>
        </>
      ) : (
        !error && (
          <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center">
            <p className="text-base font-bold text-stone-800">{t("noResults")}</p>
            <p className="mt-1 text-sm text-stone-500">
              {radiusKm < 500 || category !== "ALL" || query
                ? t("expandHint")
                : "No live farm produce listed yet. Sign up as a Farmer to publish the first harvest!"}
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {(radiusKm < 500 || category !== "ALL" || query || maxPrice != null) && (
                <button
                  type="button"
                  onClick={() => {
                    setRadiusKm(500);
                    setCategory("ALL");
                    setQuery("");
                    setMaxPrice(null);
                  }}
                  className="min-h-[44px] rounded-xl bg-emerald-900 px-5 text-sm font-bold text-white"
                >
                  Clear Filters
                </button>
              )}
              <a
                href="/login"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-orange-600 px-5 text-sm font-bold text-white"
              >
                Sign Up as Farmer
              </a>
            </div>
          </div>
        )
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-stone-200/70" />}>
      <HomePageContent />
    </Suspense>
  );
}
