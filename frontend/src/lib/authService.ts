import { apiFetch, getStoredRefreshToken } from "./api";
import type { AppLocale, AuthResponse, UserRole } from "./types";

export type AuthMode = "SIGNIN" | "SIGNUP";

export interface CountryCodeOption {
  code: string;
  label: string;
  flag: string;
  placeholder: string;
}

export const COUNTRY_CODES: CountryCodeOption[] = [
  { code: "+91", label: "India", flag: "IN", placeholder: "98480 11111" },
  { code: "+1", label: "USA / Canada", flag: "US", placeholder: "415 555 2671" },
  { code: "+44", label: "United Kingdom", flag: "GB", placeholder: "7911 123456" },
  { code: "+971", label: "UAE", flag: "AE", placeholder: "50 123 4567" },
  { code: "+65", label: "Singapore", flag: "SG", placeholder: "8123 4567" },
  { code: "+61", label: "Australia", flag: "AU", placeholder: "412 345 678" },
];

export interface SendOtpResponse {
  message: string;
  maskedPhone: string;
  expiresInSeconds: number;
  resendCooldownSeconds: number;
  userExists: boolean;
  devOtpHint: string | null;
}

/**
 * Strips spaces/dashes/parens and strictly validates:
 * - India (+91): exactly 10 digits starting with 6-9.
 * - Other country codes: valid E.164 format (+[1-9][0-9]{7,14}).
 */
export function validateAndNormalizePhone(
  countryCode: string,
  rawInput: string
): { valid: true; normalized: string } | { valid: false; error: string } {
  const cleaned = rawInput.trim().replace(/[\s\-()]/g, "");
  if (!cleaned) {
    return { valid: false, error: "Please enter your mobile number." };
  }

  // Allow user to accidentally paste full number starting with '+'
  const digitsOnly = cleaned.replace(/[^0-9]/g, "");
  if (countryCode === "+91") {
    let local = digitsOnly;
    if (local.length === 12 && local.startsWith("91")) {
      local = local.slice(2);
    }
    if (!/^[6-9]\d{9}$/.test(local)) {
      return {
        valid: false,
        error: "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.",
      };
    }
    return { valid: true, normalized: `+91${local}` };
  }

  const candidate = cleaned.startsWith("+") ? `+${digitsOnly}` : `${countryCode}${digitsOnly}`;
  if (!/^\+[1-9]\d{7,14}$/.test(candidate)) {
    return {
      valid: false,
      error: "Enter a valid phone number in international format (8–15 digits).",
    };
  }
  return { valid: true, normalized: candidate };
}

export async function sendOtp(params: {
  phone: string;
  mode: AuthMode;
  preferredLanguage: AppLocale;
}): Promise<SendOtpResponse> {
  return apiFetch<SendOtpResponse>("/auth/otp/send", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export async function verifyOtp(params: {
  phone: string;
  otp: string;
  mode: AuthMode;
  role?: UserRole;
  fullName?: string;
  preferredLanguage: AppLocale;
}): Promise<AuthResponse> {
  return apiFetch<AuthResponse>("/auth/otp/verify", {
    method: "POST",
    body: JSON.stringify(params),
  });
}

export async function revokeServerSession(): Promise<void> {
  const refreshToken = getStoredRefreshToken();
  if (!refreshToken) return;
  try {
    await apiFetch<void>("/auth/logout", {
      method: "POST",
      body: JSON.stringify({ refreshToken }),
    }, false);
  } catch {
    // Still clear local session even if server unreachable
  }
}
