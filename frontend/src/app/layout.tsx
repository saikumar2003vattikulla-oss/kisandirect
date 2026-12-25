import type { Metadata, Viewport } from "next";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import { AuthProvider } from "@/lib/auth-context";
import type { AppLocale } from "@/lib/types";
import { Navbar } from "@/components/Navbar";
import { BottomNav } from "@/components/BottomNav";
import { PwaRegister } from "@/components/PwaRegister";
import { AiAssistantWidget } from "@/components/AiAssistantWidget";
import "./globals.css";

export const metadata: Metadata = {
  title: "KisanDirect — Direct Farmer-to-Buyer Marketplace",
  description:
    "Buy fresh farm produce directly from verified farmers across Andhra Pradesh and Telangana.",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "KisanDirect",
  },
};

export const viewport: Viewport = {
  themeColor: "#14532d",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = (await getLocale()) as AppLocale;
  const messages = await getMessages();

  return (
    <html lang={locale}>
      <body className="min-h-screen bg-[#fafaf7] text-stone-900 antialiased">
        <NextIntlClientProvider locale={locale} messages={messages}>
          <AuthProvider initialLocale={locale}>
            <PwaRegister />
            <Navbar />
            <main className="mx-auto max-w-6xl px-4 pb-24 pt-4 md:pb-12 md:pt-6">
              {children}
            </main>
            <BottomNav />
            <AiAssistantWidget />
          </AuthProvider>
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
