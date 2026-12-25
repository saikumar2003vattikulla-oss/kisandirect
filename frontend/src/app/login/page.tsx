"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  ArrowRight,
  Clock,
  Leaf,
  Loader2,
  Phone,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { ApiError } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import {
  COUNTRY_CODES,
  sendOtp,
  validateAndNormalizePhone,
  verifyOtp,
  type AuthMode,
} from "@/lib/authService";
import type { UserRole } from "@/lib/types";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

const DEMO_ACCOUNTS: { label: string; phone: string; role: UserRole }[] = [
  { label: "Farmer (Ramesh, Medchal)", phone: "9848011111", role: "FARMER" },
  { label: "Buyer (Priya, Hyderabad)", phone: "9000011111", role: "END_USER" },
  { label: "Retailer (Balaji Fresh Mart)", phone: "9000022222", role: "RETAILER" },
  { label: "Admin", phone: "9999900000", role: "ADMIN" },
];

function OtpSixBoxInput({
  value,
  onChange,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  disabled?: boolean;
}) {
  const refs = useRef<Array<HTMLInputElement | null>>([]);
  const digits = Array.from({ length: 6 }, (_, i) => value[i] ?? "");

  useEffect(() => {
    refs.current[0]?.focus();
  }, []);

  const updateAt = (index: number, char: string) => {
    const arr = [...digits];
    arr[index] = char;
    onChange(arr.join(""));
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace") {
      if (digits[index]) {
        updateAt(index, "");
      } else if (index > 0) {
        updateAt(index - 1, "");
        refs.current[index - 1]?.focus();
      }
      e.preventDefault();
    } else if (e.key === "ArrowLeft" && index > 0) {
      refs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < 5) {
      refs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6);
    if (!pasted) return;
    onChange(pasted);
    const focusIdx = Math.min(pasted.length, 5);
    refs.current[focusIdx]?.focus();
  };

  return (
    <div className="flex items-center justify-between gap-2" role="group" aria-label="6-digit OTP">
      {digits.map((digit, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="text"
          inputMode="numeric"
          autoComplete={i === 0 ? "one-time-code" : "off"}
          maxLength={1}
          disabled={disabled}
          value={digit}
          onPaste={handlePaste}
          onKeyDown={(e) => handleKeyDown(i, e)}
          onChange={(e) => {
            const clean = e.target.value.replace(/\D/g, "");
            if (!clean) {
              updateAt(i, "");
              return;
            }
            if (clean.length > 1) {
              const sliced = clean.slice(0, 6);
              onChange(sliced);
              refs.current[Math.min(sliced.length, 5)]?.focus();
              return;
            }
            updateAt(i, clean);
            if (i < 5) refs.current[i + 1]?.focus();
          }}
          aria-label={`OTP digit ${i + 1}`}
          className="h-14 w-full max-w-[52px] rounded-xl border-2 border-stone-300 bg-white text-center text-xl font-extrabold text-emerald-950 transition focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20 disabled:opacity-50"
        />
      ))}
    </div>
  );
}

function formatMmSs(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function LoginPage() {
  const t = useTranslations("login");
  const router = useRouter();
  const { locale, setSession } = useAuth();

  const [mode, setMode] = useState<AuthMode>("SIGNIN");
  const [step, setStep] = useState<"phone" | "otp">("phone");

  // Form fields
  const [countryCode, setCountryCode] = useState("+91");
  const [phoneInput, setPhoneInput] = useState("");
  const [normalizedPhone, setNormalizedPhone] = useState("");
  const [maskedPhone, setMaskedPhone] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState<UserRole>("END_USER");
  const [otp, setOtp] = useState("");

  // Timers & state
  const [devHint, setDevHint] = useState<string | null>(null);
  const [resendTimer, setResendTimer] = useState(0);
  const [expiryTimer, setExpiryTimer] = useState(0);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [switchPrompt, setSwitchPrompt] = useState<AuthMode | null>(null);

  useEffect(() => {
    if (resendTimer <= 0 && expiryTimer <= 0) return;
    const id = setInterval(() => {
      setResendTimer((s) => Math.max(0, s - 1));
      setExpiryTimer((s) => Math.max(0, s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [resendTimer, expiryTimer]);

  const currentCountry =
    COUNTRY_CODES.find((c) => c.code === countryCode) ?? COUNTRY_CODES[0];

  const switchMode = (nextMode: AuthMode) => {
    setMode(nextMode);
    setStep("phone");
    setError(null);
    setSwitchPrompt(null);
    setOtp("");
  };

  const requestOtp = async (targetNormalized: string, targetMode: AuthMode, isResend = false) => {
    if (isResend) setResending(true);
    else setBusy(true);
    setError(null);
    setSwitchPrompt(null);

    try {
      const res = await sendOtp({
        phone: targetNormalized,
        mode: targetMode,
        preferredLanguage: locale,
      });
      setNormalizedPhone(targetNormalized);
      setMaskedPhone(res.maskedPhone);
      setDevHint(res.devOtpHint);
      setResendTimer(res.resendCooldownSeconds ?? 30);
      setExpiryTimer(res.expiresInSeconds ?? 300);
      setOtp(res.devOtpHint ?? "");
      setStep("otp");
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.status === 409) {
          setSwitchPrompt("SIGNIN");
        } else if (err.status === 404) {
          setSwitchPrompt("SIGNUP");
        }
        setError(err.message);
      } else {
        setError("Network error while sending OTP. Please check your connection and try again.");
      }
    } finally {
      setBusy(false);
      setResending(false);
    }
  };

  const handleSendSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSwitchPrompt(null);

    if (mode === "SIGNUP" && !fullName.trim()) {
      setError("Please enter your full name to create an account.");
      return;
    }

    const validated = validateAndNormalizePhone(countryCode, phoneInput);
    if (!validated.valid) {
      setError(validated.error);
      return;
    }

    await requestOtp(validated.normalized, mode, false);
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.length !== 6) {
      setError("Please enter all 6 digits of the OTP.");
      return;
    }
    if (expiryTimer === 0) {
      setError("OTP has expired. Please tap 'Resend OTP' to get a new code.");
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const auth = await verifyOtp({
        phone: normalizedPhone,
        otp,
        mode,
        role: mode === "SIGNUP" ? role : undefined,
        fullName: mode === "SIGNUP" ? fullName.trim() : undefined,
        preferredLanguage: locale,
      });
      setSession(auth);
      if (auth.user.role === "FARMER") router.push("/farmer");
      else if (auth.user.role === "ADMIN") router.push("/admin");
      else if (auth.isNewUser) router.push("/profile");
      else router.push("/");
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
      } else {
        setError("Network error while verifying OTP. Please try again.");
      }
    } finally {
      setBusy(false);
    }
  };

  const handleDemoClick = (acc: (typeof DEMO_ACCOUNTS)[number]) => {
    setMode("SIGNIN");
    setCountryCode("+91");
    setPhoneInput(acc.phone);
    setRole(acc.role);
    void requestOtp(`+91${acc.phone}`, "SIGNIN", false);
  };

  return (
    <div className="mx-auto max-w-md space-y-5 py-4">
      <div className="rounded-3xl border border-stone-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-900 text-white shadow-sm">
            <Leaf className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-extrabold text-emerald-950">{t("title")}</h1>
          <p className="mt-1 text-sm text-stone-600">{t("subtitle")}</p>
        </div>

        {/* Language Selector */}
        <div className="mt-4 flex flex-col items-center gap-2 rounded-2xl bg-emerald-50/70 p-3">
          <span className="text-xs font-bold uppercase tracking-wide text-emerald-900">
            {t("chooseLang")}
          </span>
          <LanguageSwitcher />
        </div>

        {/* Sign In / Sign Up Switcher */}
        <div className="mt-5 grid grid-cols-2 rounded-2xl bg-stone-100 p-1">
          <button
            type="button"
            onClick={() => switchMode("SIGNIN")}
            className={`min-h-[44px] rounded-xl text-sm font-extrabold transition ${
              mode === "SIGNIN"
                ? "bg-white text-emerald-950 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => switchMode("SIGNUP")}
            className={`min-h-[44px] rounded-xl text-sm font-extrabold transition ${
              mode === "SIGNUP"
                ? "bg-white text-emerald-950 shadow-xs"
                : "text-stone-600 hover:text-stone-900"
            }`}
          >
            Sign Up
          </button>
        </div>

        {step === "phone" ? (
          <form onSubmit={handleSendSubmit} className="mt-5 space-y-4">
            {mode === "SIGNUP" && (
              <>
                <div>
                  <label className="mb-1.5 block text-sm font-bold text-stone-800">
                    Full Name <span className="text-rose-600">*</span>
                  </label>
                  <div className="relative">
                    <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Srinivas Reddy"
                      className="min-h-[50px] w-full rounded-xl border border-stone-300 pl-11 pr-4 text-sm font-semibold focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-sm font-bold text-stone-800">
                    {t("roleLabel")}
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(["END_USER", "RETAILER", "FARMER"] as UserRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRole(r)}
                        className={`min-h-[46px] rounded-xl border px-2 text-xs font-bold transition ${
                          role === r
                            ? "border-emerald-900 bg-emerald-900 text-white"
                            : "border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100"
                        }`}
                      >
                        {t(`roles.${r}`)}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="mb-1.5 block text-sm font-bold text-stone-800">
                Mobile Number <span className="text-rose-600">*</span>
              </label>
              <div className="flex gap-2">
                <select
                  aria-label="Country code"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="min-h-[52px] rounded-xl border border-stone-300 bg-stone-50 px-2.5 text-sm font-bold text-stone-800 focus:border-emerald-800 focus:outline-none"
                >
                  {COUNTRY_CODES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.flag} {c.code}
                    </option>
                  ))}
                </select>
                <div className="relative flex-1">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="tel"
                    inputMode="tel"
                    required
                    value={phoneInput}
                    onChange={(e) => {
                      setPhoneInput(e.target.value);
                      if (error) setError(null);
                      if (switchPrompt) setSwitchPrompt(null);
                    }}
                    placeholder={currentCountry.placeholder}
                    className="min-h-[52px] w-full rounded-xl border border-stone-300 pl-10 pr-3 text-base font-semibold tracking-wide focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
                  />
                </div>
              </div>
              {countryCode === "+91" && (
                <p className="mt-1 text-[11px] font-medium text-stone-500">
                  10-digit Indian mobile starting with 6–9 (spaces/dashes stripped automatically).
                </p>
              )}
            </div>

            {error && (
              <div
                role="alert"
                className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-800"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{error}</span>
                </div>
                {switchPrompt && (
                  <button
                    type="button"
                    onClick={() => switchMode(switchPrompt)}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-900 px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Switch to {switchPrompt === "SIGNIN" ? "Sign In" : "Sign Up"}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-orange-600 text-base font-extrabold text-white shadow-xs transition hover:bg-orange-700 disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Sending OTP...
                </>
              ) : (
                t("sendOtp")
              )}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifySubmit} className="mt-5 space-y-4">
            <div className="rounded-2xl bg-emerald-50 p-3 text-center text-sm text-emerald-950">
              <div className="font-bold">
                <ShieldCheck className="mr-1 inline h-4 w-4 text-emerald-700" />
                OTP sent to {maskedPhone}
              </div>
              {devHint && (
                <div className="mt-1 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                  Local Dev OTP: {devHint}
                </div>
              )}
              <div className="mt-1 flex items-center justify-center gap-1 text-xs font-semibold text-emerald-800">
                <Clock className="h-3.5 w-3.5" />
                {expiryTimer > 0
                  ? `Expires in ${formatMmSs(expiryTimer)}`
                  : "OTP expired — please resend"}
              </div>
            </div>

            <div>
              <label className="mb-2 block text-center text-sm font-bold text-stone-800">
                {t("otpLabel")}
              </label>
              <OtpSixBoxInput value={otp} onChange={setOtp} disabled={busy} />
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={busy || otp.length !== 6}
              className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 text-base font-extrabold text-white transition hover:bg-emerald-800 disabled:opacity-60"
            >
              {busy ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  Verifying...
                </>
              ) : mode === "SIGNUP" ? (
                "Verify & Create Account"
              ) : (
                t("verifyOtp")
              )}
            </button>

            <div className="flex items-center justify-between pt-1 text-sm">
              <button
                type="button"
                onClick={() => {
                  setStep("phone");
                  setError(null);
                  setOtp("");
                }}
                className="font-semibold text-stone-600 hover:underline"
              >
                {t("changePhone")}
              </button>

              <button
                type="button"
                disabled={resendTimer > 0 || resending}
                onClick={() => requestOtp(normalizedPhone, mode, true)}
                className="inline-flex items-center gap-1 font-bold text-emerald-900 hover:underline disabled:cursor-not-allowed disabled:text-stone-400"
              >
                {resending && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {!resending && <RefreshCw className="h-3.5 w-3.5" />}
                {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend OTP"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Quick Demo Buttons */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4">
        <p className="mb-2.5 text-xs font-bold uppercase tracking-wide text-stone-500">
          {t("quickDemo")}
        </p>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.phone}
              type="button"
              onClick={() => handleDemoClick(acc)}
              className="min-h-[44px] rounded-xl border border-stone-200 bg-stone-50 px-3 text-left text-xs font-bold text-stone-800 transition hover:border-emerald-700 hover:bg-emerald-50"
            >
              <div>{acc.label}</div>
              <div className="text-[11px] font-medium text-stone-500">+91 {acc.phone}</div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
