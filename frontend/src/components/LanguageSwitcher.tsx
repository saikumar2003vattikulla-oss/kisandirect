"use client";

import { useAuth } from "@/lib/auth-context";
import type { AppLocale } from "@/lib/types";
import { Globe } from "lucide-react";

const LANGS: { code: AppLocale; label: string }[] = [
  { code: "en", label: "EN" },
  { code: "te", label: "తెలుగు" },
  { code: "ta", label: "தமிழ்" },
];

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, setLocale } = useAuth();

  return (
    <div
      className="inline-flex items-center gap-1 rounded-full border border-emerald-900/15 bg-white p-1 shadow-xs"
      role="group"
      aria-label="Language selector"
    >
      {!compact && <Globe className="ml-2 h-4 w-4 text-emerald-800" />}
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => {
            if (l.code !== locale) setLocale(l.code);
          }}
          className={`min-h-[34px] rounded-full px-2.5 text-xs font-semibold transition sm:px-3 ${
            locale === l.code
              ? "bg-emerald-900 text-white shadow-xs"
              : "text-stone-700 hover:bg-emerald-50"
          }`}
        >
          {l.label}
        </button>
      ))}
    </div>
  );
}
