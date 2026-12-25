"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiFetch, clearTokens, getStoredToken, storeTokens } from "./api";
import { revokeServerSession } from "./authService";
import type { AppLocale, AuthResponse, UserProfile } from "./types";

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  setSession: (auth: AuthResponse) => void;
  refreshUser: () => Promise<void>;
  logout: () => void;
  locale: AppLocale;
  setLocale: (lang: AppLocale) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({
  initialLocale,
  children,
}: {
  initialLocale: AppLocale;
  children: React.ReactNode;
}) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [locale, setLocaleState] = useState<AppLocale>(initialLocale);

  const setLocale = useCallback((lang: AppLocale) => {
    setLocaleState(lang);
    document.cookie = `NEXT_LOCALE=${lang}; path=/; max-age=31536000; SameSite=Lax`;
    localStorage.setItem("kd_locale", lang);
    // Trigger lightweight refresh so next-intl server config picks up the cookie
    window.location.reload();
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getStoredToken();
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<UserProfile>("/auth/me");
      setUser(me);
      localStorage.setItem("kd_user", JSON.stringify(me));
    } catch {
      clearTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cached = localStorage.getItem("kd_user");
    if (cached) {
      try {
        setUser(JSON.parse(cached));
      } catch {
        // ignore corrupt cache
      }
    }
    refreshUser();
  }, [refreshUser]);

  const setSession = useCallback((auth: AuthResponse) => {
    storeTokens(auth.accessToken, auth.refreshToken);
    setUser(auth.user);
    localStorage.setItem("kd_user", JSON.stringify(auth.user));
  }, []);

  const logout = useCallback(() => {
    void revokeServerSession();
    clearTokens();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, setSession, refreshUser, logout, locale, setLocale }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
