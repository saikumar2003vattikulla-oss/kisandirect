"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Check, ShieldCheck, X } from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import type { AdminFarmer, Complaint, VerificationStatus } from "@/lib/types";
import { StatusBadge } from "@/components/StatusBadge";

export default function AdminPage() {
  const t = useTranslations("admin");
  const { user } = useAuth();
  const [tab, setTab] = useState<"farmers" | "complaints">("farmers");
  const [farmers, setFarmers] = useState<AdminFarmer[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);

  const load = useCallback(async () => {
    if (user?.role !== "ADMIN") return;
    const [f, c] = await Promise.all([
      apiFetch<AdminFarmer[]>("/admin/farmers"),
      apiFetch<Complaint[]>("/admin/complaints"),
    ]);
    setFarmers(f);
    setComplaints(c);
  }, [user]);

  useEffect(() => {
    load();
  }, [load]);

  const setVerification = async (id: string, status: VerificationStatus) => {
    await apiFetch(`/admin/farmers/${id}/verification`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    await load();
  };

  const resolveComplaint = async (id: string, status: "RESOLVED" | "DISMISSED") => {
    await apiFetch(`/admin/complaints/${id}`, {
      method: "PATCH",
      body: JSON.stringify({ status, resolutionNote: `Marked ${status} by admin` }),
    });
    await load();
  };

  if (user?.role !== "ADMIN") {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-xs">
        <p className="font-bold text-stone-800">Admin access required.</p>
        <Link href="/login" className="mt-4 inline-flex min-h-[46px] items-center rounded-xl bg-emerald-900 px-5 text-sm font-bold text-white">
          Login as Admin
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold text-emerald-950">
        <ShieldCheck className="h-7 w-7 text-emerald-800" />
        {t("title")}
      </h1>

      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => setTab("farmers")}
          className={`min-h-[44px] rounded-xl px-4 text-sm font-bold ${
            tab === "farmers" ? "bg-emerald-900 text-white" : "border border-stone-200 bg-white text-stone-700"
          }`}
        >
          {t("farmersTab")} ({farmers.length})
        </button>
        <button
          type="button"
          onClick={() => setTab("complaints")}
          className={`min-h-[44px] rounded-xl px-4 text-sm font-bold ${
            tab === "complaints" ? "bg-emerald-900 text-white" : "border border-stone-200 bg-white text-stone-700"
          }`}
        >
          {t("complaintsTab")} ({complaints.length})
        </button>
      </div>

      {tab === "farmers" ? (
        <div className="space-y-3">
          {farmers.map((f) => (
            <div key={f.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-extrabold text-stone-900">{f.farmName}</h2>
                  <StatusBadge status={f.status} />
                </div>
                <p className="text-xs text-stone-600">
                  {f.farmerName} ({f.maskedPhone}) · {f.village}, {f.district}
                </p>
              </div>
              <div className="flex gap-2">
                {f.status !== "VERIFIED" && (
                  <button
                    type="button"
                    onClick={() => setVerification(f.id, "VERIFIED")}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-emerald-900 px-3 text-xs font-bold text-white"
                  >
                    <Check className="h-4 w-4" />
                    {t("approve")}
                  </button>
                )}
                {f.status !== "REJECTED" && (
                  <button
                    type="button"
                    onClick={() => setVerification(f.id, "REJECTED")}
                    className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-800"
                  >
                    <X className="h-4 w-4" />
                    {t("reject")}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="space-y-3">
          {complaints.map((c) => (
            <div key={c.id} className="rounded-2xl border border-stone-200 bg-white p-4 shadow-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-stone-900">{c.subject}</h2>
                  <p className="mt-0.5 text-sm text-stone-700">{c.description}</p>
                  <p className="mt-1 text-xs text-stone-500">By {c.reporterName}</p>
                </div>
                <StatusBadge status={c.status} />
              </div>
              {c.status === "OPEN" && (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => resolveComplaint(c.id, "RESOLVED")}
                    className="min-h-[40px] rounded-xl bg-emerald-900 px-3.5 text-xs font-bold text-white"
                  >
                    {t("resolve")}
                  </button>
                  <button
                    type="button"
                    onClick={() => resolveComplaint(c.id, "DISMISSED")}
                    className="min-h-[40px] rounded-xl border border-stone-300 bg-stone-50 px-3.5 text-xs font-bold text-stone-700"
                  >
                    {t("dismiss")}
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
