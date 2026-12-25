"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import {
  CheckCircle2,
  Mic,
  Navigation,
  Plus,
  Sparkles,
  Trash2,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type {
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  ProductUnit,
  VoiceDraftResponse,
} from "@/lib/types";
import { formatInr, getCropName } from "@/lib/utils";
import { StatusBadge } from "@/components/StatusBadge";

export default function FarmerDashboardPage() {
  const t = useTranslations("farmer");
  const { user, locale } = useAuth();

  const [tab, setTab] = useState<"listings" | "orders">("listings");
  const [listings, setListings] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add listing form state
  const [cropNameEn, setCropNameEn] = useState("");
  const [cropNameTe, setCropNameTe] = useState("");
  const [cropNameTa, setCropNameTa] = useState("");
  const [category, setCategory] = useState<ProductCategory>("VEGETABLES");
  const [retailPrice, setRetailPrice] = useState("40");
  const [wholesalePrice, setWholesalePrice] = useState("");
  const [wholesaleMoq, setWholesaleMoq] = useState("");
  const [availableQuantity, setAvailableQuantity] = useState("100");
  const [unit, setUnit] = useState<ProductUnit>("KG");
  const [imageUrl, setImageUrl] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);

  // Voice draft state (Sarvam AI stub + optional Web Speech API mic)
  const [voiceOpen, setVoiceOpen] = useState(false);
  const [voiceText, setVoiceText] = useState("");
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceReply, setVoiceReply] = useState<string | null>(null);
  const [lastDraft, setLastDraft] = useState<VoiceDraftResponse | null>(null);
  const [voiceNotice, setVoiceNotice] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (user?.role !== "FARMER") {
      setLoading(false);
      return;
    }
    try {
      const [mine, incoming] = await Promise.all([
        apiFetch<Product[]>("/products/mine"),
        apiFetch<Order[]>("/orders/incoming"),
      ]);
      setListings(mine);
      setOrders(incoming);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load farmer data");
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleMicListen = () => {
    setVoiceNotice(null);
    const SpeechRec =
      typeof window !== "undefined"
        ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
            (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
        : null;
    if (!SpeechRec) {
      setVoiceNotice("Browser voice recording is not supported here. Type your crop details or tap a sample chip below.");
      return;
    }
    type RecognitionLike = {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onstart: (() => void) | null;
      onend: (() => void) | null;
      onerror: ((e: { error?: string }) => void) | null;
      onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
      start: () => void;
    };
    const rec = new (SpeechRec as new () => RecognitionLike)();
    rec.lang = locale === "te" ? "te-IN" : locale === "ta" ? "ta-IN" : "en-IN";
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onstart = () => setListening(true);
    rec.onend = () => setListening(false);
    rec.onerror = (ev) => {
      setListening(false);
      setVoiceNotice(`Mic error: ${ev.error ?? "unavailable"}. Please allow mic access or type instead.`);
    };
    rec.onresult = (ev) => {
      const spoken = ev.results?.[0]?.[0]?.transcript ?? "";
      if (spoken) setVoiceText(spoken);
    };
    rec.start();
  };

  const handleVoiceDraft = async (overrideText?: string) => {
    const textToParse = (overrideText ?? voiceText).trim();
    if (!textToParse) {
      setVoiceNotice("Speak with the Mic button or type something like '50 kg tomatoes at 30 rupees' first.");
      return;
    }
    setVoiceBusy(true);
    setError(null);
    setVoiceNotice(null);
    setVoiceReply(null);
    try {
      const draft = await apiFetch<VoiceDraftResponse>("/products/voice-draft", {
        method: "POST",
        body: JSON.stringify({
          transcript: textToParse,
          language: locale,
        }),
      });
      setCropNameEn(draft.cropNameEn);
      setCropNameTe(draft.cropNameTe ?? "");
      setCropNameTa(draft.cropNameTa ?? "");
      setCategory(draft.category);
      setAvailableQuantity(String(draft.suggestedQuantity));
      setRetailPrice(String(draft.suggestedRetailPrice));
      setUnit(draft.unit);
      setDescription(`Voice draft: ${draft.rawTranscript}`);
      setLastDraft(draft);
      setVoiceReply(draft.message);
      setTab("listings");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Voice draft failed");
    } finally {
      setVoiceBusy(false);
    }
  };

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await apiFetch("/products", {
        method: "POST",
        body: JSON.stringify({
          cropNameEn,
          cropNameTe: cropNameTe || null,
          cropNameTa: cropNameTa || null,
          category,
          description: description || null,
          retailPrice: Number(retailPrice),
          wholesalePrice: wholesalePrice ? Number(wholesalePrice) : null,
          wholesaleMoq: wholesaleMoq ? Number(wholesaleMoq) : null,
          availableQuantity: Number(availableQuantity),
          unit,
          imageUrls: imageUrl.trim() ? [imageUrl.trim()] : [],
          publishImmediately: true,
        }),
      });
      setCropNameEn("");
      setCropNameTe("");
      setCropNameTa("");
      setImageUrl("");
      setDescription("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save listing");
    } finally {
      setSaving(false);
    }
  };

  const publishDraft = async (productId: string) => {
    await apiFetch(`/products/${productId}`, {
      method: "PUT",
      body: JSON.stringify({ status: "ACTIVE" }),
    });
    await loadAll();
  };

  const archiveListing = async (productId: string) => {
    await apiFetch(`/products/${productId}`, { method: "DELETE" });
    await loadAll();
  };

  const advanceOrder = async (orderId: string, status: OrderStatus) => {
    await apiFetch(`/orders/${orderId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    await loadAll();
  };

  if (user?.role !== "FARMER") {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-xs">
        <p className="font-bold text-stone-800">
          Please login with a Farmer account to access the dashboard.
        </p>
        <Link href="/login" className="mt-4 inline-flex min-h-[46px] items-center rounded-xl bg-emerald-900 px-5 text-sm font-bold text-white">
          Login as Farmer
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold text-emerald-950">{t("title")}</h1>
          {user.farmerProfile && (
            <div className="mt-1 flex items-center gap-2 text-sm text-stone-600">
              <span>{user.farmerProfile.farmName}</span>
              <StatusBadge status={user.farmerProfile.verificationStatus} />
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setVoiceOpen((v) => !v)}
          className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl bg-orange-600 px-5 text-sm font-extrabold text-white shadow-sm transition hover:bg-orange-700"
        >
          <Mic className="h-5 w-5" />
          {t("voiceListing")}
        </button>
      </div>

      {/* Voice Input Panel */}
      {voiceOpen && (
        <div className="rounded-2xl border-2 border-orange-300 bg-orange-50/70 p-4 shadow-xs">
          <div className="flex items-center gap-2 text-sm font-extrabold text-orange-900">
            <Sparkles className="h-4 w-4" />
            Voice Listing Assistant
          </div>
          <p className="mt-1 text-xs text-orange-800">{t("voiceDraftNote")}</p>

          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <div className="relative flex flex-1 gap-2">
              <button
                type="button"
                onClick={handleMicListen}
                title="Speak using microphone"
                className={`inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border text-white transition ${
                  listening
                    ? "animate-pulse border-rose-600 bg-rose-600"
                    : "border-orange-600 bg-orange-600 hover:bg-orange-700"
                }`}
              >
                <Mic className="h-5 w-5" />
              </button>
              <input
                type="text"
                value={voiceText}
                onChange={(e) => setVoiceText(e.target.value)}
                placeholder={listening ? "Listening..." : t("voicePlaceholder")}
                className="min-h-[48px] flex-1 rounded-xl border border-orange-300 bg-white px-3.5 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-orange-400"
              />
            </div>
            <button
              type="button"
              disabled={voiceBusy}
              onClick={() => handleVoiceDraft()}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-emerald-900 px-5 text-sm font-bold text-white disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4" />
              {voiceBusy ? "..." : t("parseVoice")}
            </button>
          </div>

          <div className="mt-2.5 flex flex-wrap gap-1.5">
            {[
              "50 kg tomatoes at 30 rupees",
              "100 kg rice at 60 rupees",
              "20 dozen bananas at 45 rupees",
              "40 kg onions at 35 rupees",
            ].map((sample) => (
              <button
                key={sample}
                type="button"
                onClick={() => setVoiceText(sample)}
                className="rounded-full border border-orange-200 bg-white px-3 py-1 text-[11px] font-semibold text-orange-900 hover:bg-orange-100"
              >
                {sample}
              </button>
            ))}
          </div>

          {voiceNotice && (
            <p className="mt-2 rounded-xl bg-amber-100 p-2.5 text-xs font-semibold text-amber-950">
              {voiceNotice}
            </p>
          )}

          {lastDraft && voiceReply && (
            <div className="mt-3 flex flex-col justify-between gap-3 rounded-xl border border-emerald-200 bg-white p-3.5 sm:flex-row sm:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-900">
                    DRAFT SAVED
                  </span>
                  <span className="text-sm font-extrabold text-stone-900">
                    {getCropName(lastDraft, locale)}
                  </span>
                  <span className="text-xs font-bold text-emerald-800">
                    {lastDraft.suggestedQuantity} {lastDraft.unit} @ {formatInr(lastDraft.suggestedRetailPrice)}/{lastDraft.unit}
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone-600">
                  Parsed from: &ldquo;{lastDraft.rawTranscript}&rdquo; · Also shown in My Listings below.
                </p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  type="button"
                  onClick={async () => {
                    await publishDraft(lastDraft.draftProductId);
                    setLastDraft(null);
                    setVoiceReply("Draft published live to the marketplace!");
                    setVoiceText("");
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-emerald-900 px-3.5 text-xs font-bold text-white"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {t("publish")}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await archiveListing(lastDraft.draftProductId);
                    setLastDraft(null);
                    setVoiceReply(null);
                  }}
                  className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-800"
                >
                  <Trash2 className="h-4 w-4" />
                  Discard
                </button>
              </div>
            </div>
          )}

          {!lastDraft && voiceReply && (
            <p className="mt-2 rounded-xl bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-900">
              {voiceReply}
            </p>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("listings")}
          className={`min-h-[46px] rounded-xl px-5 text-sm font-bold transition ${
            tab === "listings"
              ? "bg-emerald-900 text-white"
              : "border border-stone-200 bg-white text-stone-700"
          }`}
        >
          {t("listingsTab")} ({listings.filter((l) => l.status !== "ARCHIVED").length})
        </button>
        <button
          type="button"
          onClick={() => setTab("orders")}
          className={`min-h-[46px] rounded-xl px-5 text-sm font-bold transition ${
            tab === "orders"
              ? "bg-emerald-900 text-white"
              : "border border-stone-200 bg-white text-stone-700"
          }`}
        >
          {t("ordersTab")} ({orders.length})
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {tab === "listings" ? (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Add Listing Form */}
          <form
            onSubmit={handleCreateListing}
            className="space-y-3 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs lg:col-span-5"
          >
            <h2 className="flex items-center gap-1.5 text-lg font-extrabold text-stone-900">
              <Plus className="h-5 w-5 text-emerald-800" />
              {t("addListing")}
            </h2>

            <input
              required
              placeholder={t("cropEn")}
              value={cropNameEn}
              onChange={(e) => setCropNameEn(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-stone-300 px-3 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                placeholder={t("cropTe")}
                value={cropNameTe}
                onChange={(e) => setCropNameTe(e.target.value)}
                className="min-h-[44px] rounded-xl border border-stone-300 px-3 text-sm"
              />
              <input
                placeholder={t("cropTa")}
                value={cropNameTa}
                onChange={(e) => setCropNameTa(e.target.value)}
                className="min-h-[44px] rounded-xl border border-stone-300 px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="min-h-[44px] rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold"
              >
                <option value="VEGETABLES">Vegetables</option>
                <option value="PULSES">Pulses</option>
                <option value="GRAINS">Grains</option>
                <option value="OTHERS">Others</option>
              </select>
              <select
                value={unit}
                onChange={(e) => setUnit(e.target.value as ProductUnit)}
                className="min-h-[44px] rounded-xl border border-stone-300 bg-white px-3 text-sm font-semibold"
              >
                <option value="KG">KG</option>
                <option value="QUINTAL">QUINTAL</option>
                <option value="BUNDLE">BUNDLE</option>
                <option value="DOZEN">DOZEN</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                required
                type="number"
                min="1"
                step="0.5"
                placeholder={t("retailPrice")}
                value={retailPrice}
                onChange={(e) => setRetailPrice(e.target.value)}
                className="min-h-[44px] rounded-xl border border-stone-300 px-3 text-sm"
              />
              <input
                required
                type="number"
                min="0"
                step="0.5"
                placeholder={t("stock")}
                value={availableQuantity}
                onChange={(e) => setAvailableQuantity(e.target.value)}
                className="min-h-[44px] rounded-xl border border-stone-300 px-3 text-sm"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min="1"
                step="0.5"
                placeholder={t("wholesalePrice")}
                value={wholesalePrice}
                onChange={(e) => setWholesalePrice(e.target.value)}
                className="min-h-[44px] rounded-xl border border-stone-300 px-3 text-sm"
              />
              <input
                type="number"
                min="1"
                step="0.5"
                placeholder={t("wholesaleMoq")}
                value={wholesaleMoq}
                onChange={(e) => setWholesaleMoq(e.target.value)}
                className="min-h-[44px] rounded-xl border border-stone-300 px-3 text-sm"
              />
            </div>

            <input
              type="url"
              placeholder="Photo URL (optional, https://...)"
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-stone-300 px-3 text-sm"
            />

            <textarea
              rows={2}
              placeholder="Harvest notes / quality details"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-stone-300 p-3 text-sm"
            />

            <button
              type="submit"
              disabled={saving}
              className="min-h-[50px] w-full rounded-xl bg-emerald-900 text-sm font-extrabold text-white transition hover:bg-emerald-800 disabled:opacity-60"
            >
              {saving ? "..." : t("saveListing")}
            </button>
          </form>

          {/* Existing Listings */}
          <div className="space-y-3 lg:col-span-7">
            {loading ? (
              <div className="h-40 animate-pulse rounded-2xl bg-stone-200/70" />
            ) : (
              listings
                .filter((l) => l.status !== "ARCHIVED")
                .map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-extrabold text-stone-900">
                          {getCropName(item, locale)}
                        </h3>
                        <StatusBadge status={item.status} />
                        {item.voiceDraft && (
                          <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-bold text-orange-800">
                            VOICE DRAFT
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-sm font-semibold text-emerald-900">
                        {formatInr(item.retailPrice)} / {item.unit} · {item.availableQuantity} {item.unit}
                      </p>
                      {item.wholesalePrice && (
                        <p className="text-xs text-orange-700">
                          Bulk: {formatInr(item.wholesalePrice)} (MOQ {item.wholesaleMoq})
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {item.status === "DRAFT" && (
                        <button
                          type="button"
                          onClick={() => publishDraft(item.id)}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-emerald-900 px-3 text-xs font-bold text-white"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          {t("publish")}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => archiveListing(item.id)}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-800"
                      >
                        <Trash2 className="h-4 w-4" />
                        {t("archive")}
                      </button>
                    </div>
                  </div>
                ))
            )}
          </div>
        </div>
      ) : (
        /* Incoming Orders */
        <div className="space-y-3">
          {orders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-stone-600">
              {t("noOrders")}
            </div>
          ) : (
            orders.map((order) => (
              <div key={order.id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-stone-500">{order.orderNumber}</span>
                    <h3 className="text-lg font-extrabold text-stone-900">
                      {getCropName(order, locale)} — {order.quantity} {order.unit}
                    </h3>
                    <p className="text-xs font-medium text-stone-600">
                      Buyer: {order.buyerName} ({order.maskedBuyerPhone}) · {order.orderTier} · {order.fulfillmentType.replace("_", " ")}
                    </p>
                    {order.deliveryAddress && (
                      <p className="mt-0.5 text-xs text-stone-500">{order.deliveryAddress}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <StatusBadge status={order.status} />
                    <div className="mt-1 text-xl font-extrabold text-emerald-950">
                      {formatInr(order.totalAmount)}
                    </div>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  {order.directionsToBuyerUrl && order.fulfillmentType === "DELIVERY" && (
                    <a
                      href={order.directionsToBuyerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 text-xs font-bold text-emerald-900"
                    >
                      <Navigation className="h-4 w-4" />
                      Directions to Buyer
                    </a>
                  )}
                  {order.status === "PENDING" && (
                    <button
                      type="button"
                      onClick={() => advanceOrder(order.id, "CONFIRMED")}
                      className="min-h-[42px] rounded-xl bg-blue-700 px-4 text-xs font-bold text-white"
                    >
                      {t("confirm")}
                    </button>
                  )}
                  {order.status === "CONFIRMED" && order.fulfillmentType === "DELIVERY" && (
                    <button
                      type="button"
                      onClick={() => advanceOrder(order.id, "OUT_FOR_DELIVERY")}
                      className="min-h-[42px] rounded-xl bg-indigo-700 px-4 text-xs font-bold text-white"
                    >
                      {t("outForDelivery")}
                    </button>
                  )}
                  {order.status === "CONFIRMED" && order.fulfillmentType === "FARM_PICKUP" && (
                    <button
                      type="button"
                      onClick={() => advanceOrder(order.id, "READY_FOR_PICKUP")}
                      className="min-h-[42px] rounded-xl bg-purple-700 px-4 text-xs font-bold text-white"
                    >
                      {t("readyForPickup")}
                    </button>
                  )}
                  {(order.status === "OUT_FOR_DELIVERY" || order.status === "READY_FOR_PICKUP") && (
                    <button
                      type="button"
                      onClick={() => advanceOrder(order.id, "COMPLETED")}
                      className="min-h-[42px] rounded-xl bg-emerald-900 px-4 text-xs font-bold text-white"
                    >
                      {t("complete")}
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
