"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  Leaf,
  LogOut,
  Package,
  ShieldCheck,
  Store,
  Tractor,
  User,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { LanguageSwitcher } from "./LanguageSwitcher";

export function Navbar() {
  const t = useTranslations();
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  const linkClass = (href: string) =>
    `inline-flex min-h-[42px] items-center gap-1.5 rounded-xl px-3 text-sm font-semibold transition ${
      pathname === href
        ? "bg-emerald-100 text-emerald-950"
        : "text-stone-700 hover:bg-stone-100"
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2.5">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-900 text-white shadow-sm">
            <Leaf className="h-5 w-5" />
          </span>
          <div className="leading-tight">
            <div className="text-lg font-extrabold tracking-tight text-emerald-950">
              {t("brand")}
            </div>
            <div className="hidden text-[11px] font-medium text-stone-500 sm:block">
              {t("tagline")}
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          <Link href="/" className={linkClass("/")}>
            <Store className="h-4 w-4" />
            {t("nav.home")}
          </Link>
          {user && (
            <Link href="/orders" className={linkClass("/orders")}>
              <Package className="h-4 w-4" />
              {t("nav.orders")}
            </Link>
          )}
          {user?.role === "FARMER" && (
            <Link href="/farmer" className={linkClass("/farmer")}>
              <Tractor className="h-4 w-4" />
              {t("nav.farmer")}
            </Link>
          )}
          {user?.role === "ADMIN" && (
            <Link href="/admin" className={linkClass("/admin")}>
              <ShieldCheck className="h-4 w-4" />
              {t("nav.admin")}
            </Link>
          )}
          {user && (
            <Link href="/profile" className={linkClass("/profile")}>
              <User className="h-4 w-4" />
              {t("nav.profile")}
            </Link>
          )}
        </nav>

        <div className="flex items-center gap-2">
          <LanguageSwitcher compact />
          {user ? (
            <button
              type="button"
              onClick={() => {
                logout();
                router.push("/");
              }}
              className="hidden min-h-[40px] items-center gap-1.5 rounded-xl border border-stone-200 px-3 text-sm font-semibold text-stone-700 hover:bg-stone-100 md:inline-flex"
            >
              <LogOut className="h-4 w-4" />
              {t("nav.logout")}
            </button>
          ) : (
            <Link
              href="/login"
              className="inline-flex min-h-[40px] items-center rounded-xl bg-orange-600 px-4 text-sm font-bold text-white shadow-xs transition hover:bg-orange-700"
            >
              {t("nav.login")}
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
