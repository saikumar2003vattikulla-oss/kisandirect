"use client";

import { useState } from "react";
import { useTranslations } from "next-intl";
import { Star, X } from "lucide-react";
import { apiFetch } from "@/lib/api";

export function ReviewModal({
  orderId,
  cropName,
  onClose,
  onSubmitted,
}: {
  orderId: string;
  cropName: string;
  onClose: () => void;
  onSubmitted: () => void;
}) {
  const t = useTranslations("orders");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await apiFetch("/reviews", {
        method: "POST",
        body: JSON.stringify({ orderId, rating, comment }),
      });
      onSubmitted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit review");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-stone-900">
              {t("reviewTitle")}
            </h2>
            <p className="text-sm text-stone-500">{cropName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-2 text-stone-500 hover:bg-stone-100"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div className="flex items-center justify-center gap-2 py-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                className="rounded-xl p-2 transition hover:scale-110"
              >
                <Star
                  className={`h-9 w-9 ${
                    star <= rating
                      ? "fill-amber-400 text-amber-500"
                      : "text-stone-300"
                  }`}
                />
              </button>
            ))}
          </div>

          <div>
            <label className="mb-1 block text-sm font-semibold text-stone-700">
              {t("reviewComment")}
            </label>
            <textarea
              rows={3}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Fresh harvest, fast pickup..."
              className="w-full rounded-xl border border-stone-300 p-3 text-sm focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-rose-50 p-3 text-sm font-medium text-rose-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="min-h-[48px] w-full rounded-xl bg-emerald-900 text-base font-bold text-white transition hover:bg-emerald-800 disabled:opacity-60"
          >
            {submitting ? "..." : t("submitReview")}
          </button>
        </form>
      </div>
    </div>
  );
}
