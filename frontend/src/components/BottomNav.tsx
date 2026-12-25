"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { Package, ShieldCheck, Store, Tractor, User } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

export function BottomNav() {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const { user } = useAuth();

  const items = [
    { href: "/", label: t("home"), icon: Store, show: true },
    { href: "/orders", label: t("orders"), icon: Package, show: !!user },
    { href: "/farmer", label: t("farmer"), icon: Tractor, show: user?.role === "FARMER" },
    { href: "/admin", label: t("admin"), icon: ShieldCheck, show: user?.role === "ADMIN" },
    { href: user ? "/profile" : "/login", label: user ? t("profile") : t("login"), icon: User, show: true },
  ].filter((i) => i.show);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white/95 pb-safe backdrop-blur-md md:hidden">
      <div className="mx-auto flex max-w-md items-center justify-around px-2 py-1.5">
        {items.map((item) => {
          const active = pathname === item.href;
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex min-h-[52px] min-w-[64px] flex-col items-center justify-center rounded-xl px-2 text-[11px] font-semibold transition ${
                active ? "text-emerald-900" : "text-stone-500"
              }`}
            >
              <span
                className={`mb-0.5 flex h-8 w-12 items-center justify-center rounded-full ${
                  active ? "bg-emerald-100" : ""
                }`}
              >
                <Icon className="h-5 w-5" />
              </span>
              {item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
