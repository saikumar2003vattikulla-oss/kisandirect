"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Loader2,
  LocateFixed,
  LogOut,
  MapPin,
  Save,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { buildDirectionsUrl, CITY_PRESETS } from "@/lib/utils";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";

type NominatimAddress = {
  road?: string;
  neighbourhood?: string;
  suburb?: string;
  village?: string;
  hamlet?: string;
  town?: string;
  city?: string;
  county?: string;
  state_district?: string;
  state?: string;
  postcode?: string;
};

type LocationSource = "saved" | "gps" | "preset" | "manual";

function extractIndianPincode(text: string): string {
  const match = text.match(/\b[1-9]\d{5}\b/);
  return match ? match[0] : "";
}

export default function ProfilePage() {
  const t = useTranslations("profile");
  const router = useRouter();
  const { user, loading, refreshUser, logout } = useAuth();

  // Basic profile fields
  const [fullName, setFullName] = useState("");
  const [farmName, setFarmName] = useState("");
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMsg, setProfileMsg] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  // Location fields
  const [address, setAddress] = useState("");
  const [village, setVillage] = useState("");
  const [district, setDistrict] = useState("");
  const [stateName, setStateName] = useState("");
  const [pincode, setPincode] = useState("");
  const [latitude, setLatitude] = useState<string>("");
  const [longitude, setLongitude] = useState<string>("");
  const [locationSource, setLocationSource] = useState<LocationSource>("saved");

  // Location UI states
  const [locating, setLocating] = useState(false);
  const [locSaving, setLocSaving] = useState(false);
  const [locError, setLocError] = useState<string | null>(null);
  const [locSuccess, setLocSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName);
    setAddress(user.address ?? "");
    setPincode(extractIndianPincode(user.address ?? ""));
    setLatitude(user.latitude != null ? String(user.latitude) : "");
    setLongitude(user.longitude != null ? String(user.longitude) : "");
    setLocationSource("saved");
    if (user.farmerProfile) {
      setFarmName(user.farmerProfile.farmName);
      setVillage(user.farmerProfile.village);
      setDistrict(user.farmerProfile.district);
      setStateName(user.farmerProfile.state || "Telangana");
    }
  }, [user]);

  if (loading) {
    return <div className="mx-auto h-64 max-w-2xl animate-pulse rounded-2xl bg-stone-200/70" />;
  }

  if (!user) {
    return (
      <div className="rounded-2xl bg-white p-8 text-center shadow-xs">
        <p className="mb-4 text-sm font-semibold text-stone-700">
          Please login to manage your profile and farm location.
        </p>
        <Link
          href="/login"
          className="inline-flex min-h-[46px] items-center rounded-xl bg-orange-600 px-5 text-sm font-bold text-white"
        >
          Login
        </Link>
      </div>
    );
  }

  const isFarmer = user.role === "FARMER";
  const savedMapUrl = buildDirectionsUrl(user.latitude, user.longitude);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaving(true);
    setProfileMsg(null);
    try {
      await apiFetch("/auth/me", {
        method: "PUT",
        body: JSON.stringify({
          fullName: fullName.trim(),
          farmName: isFarmer ? farmName.trim() : undefined,
        }),
      });
      await refreshUser();
      setProfileMsg({ type: "ok", text: t("saved") });
    } catch (err) {
      setProfileMsg({
        type: "err",
        text: err instanceof Error ? err.message : "Could not update profile.",
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleUseCurrentLocation = () => {
    setLocError(null);
    setLocSuccess(null);

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocError(
        "Geolocation is not supported by your browser. Please enter your location manually below."
      );
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lng = Number(position.coords.longitude.toFixed(6));
        setLatitude(String(lat));
        setLongitude(String(lng));
        setLocationSource("gps");

        // Free reverse geocoding via OpenStreetMap Nominatim
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 8000);
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&addressdetails=1`,
            {
              signal: controller.signal,
              headers: { Accept: "application/json" },
            }
          );
          clearTimeout(timeoutId);

          if (!res.ok) throw new Error("Reverse geocoding unavailable");
          const data = (await res.json()) as {
            display_name?: string;
            address?: NominatimAddress;
          };
          const a = data.address ?? {};
          const detectedVillage =
            a.village || a.hamlet || a.suburb || a.neighbourhood || a.town || a.city || "";
          const detectedDistrict = a.state_district || a.county || a.city || "";
          const detectedState = a.state || "";
          const detectedPin = a.postcode || "";

          const readableParts = [
            a.road,
            a.neighbourhood || a.suburb,
            detectedVillage,
            detectedDistrict && detectedDistrict !== detectedVillage ? detectedDistrict : "",
            detectedState,
            detectedPin,
          ].filter(Boolean);

          const readableAddress =
            readableParts.length > 0 ? readableParts.join(", ") : (data.display_name ?? "");

          if (readableAddress) setAddress(readableAddress);
          if (detectedVillage) setVillage(detectedVillage);
          if (detectedDistrict) setDistrict(detectedDistrict);
          if (detectedState) setStateName(detectedState);
          if (detectedPin) setPincode(detectedPin);

          setLocSuccess(
            "GPS location detected! Please review or edit the address fields below, then click Save Location."
          );
        } catch {
          setLocError(
            "GPS coordinates captured, but we couldn't look up the street address. Please enter or verify your address manually and click Save Location."
          );
        } finally {
          setLocating(false);
        }
      },
      (geoErr) => {
        setLocating(false);
        if (geoErr.code === geoErr.PERMISSION_DENIED) {
          setLocError(
            "Location permission was denied. Please enable location access in your browser settings or enter your location manually below."
          );
        } else if (geoErr.code === geoErr.TIMEOUT) {
          setLocError(
            "Fetching your GPS location timed out. Please try again outdoors or enter your location manually below."
          );
        } else {
          setLocError(
            "GPS location is currently unavailable on this device. Please enter your location manually below."
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 60000,
      }
    );
  };

  const handleSaveLocation = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocError(null);
    setLocSuccess(null);

    const cleanAddress = address.trim();
    const cleanVillage = village.trim();
    const cleanDistrict = district.trim();
    const cleanState = stateName.trim();
    const cleanPin = pincode.trim();

    if (!cleanAddress && !cleanVillage) {
      setLocError("Please enter an address or village before saving your location.");
      return;
    }
    if (isFarmer && (!cleanVillage || !cleanDistrict || !cleanState)) {
      setLocError("For farmers, Village, District, and State are required.");
      return;
    }
    if (cleanPin && !/^[1-9]\d{5}$/.test(cleanPin)) {
      setLocError("Please enter a valid 6-digit Indian pincode or leave it blank.");
      return;
    }

    // Ensure pincode is reflected in the single saved address string (no DB schema change required)
    let finalAddress = cleanAddress || [cleanVillage, cleanDistrict, cleanState].filter(Boolean).join(", ");
    if (cleanPin && !finalAddress.includes(cleanPin)) {
      finalAddress = `${finalAddress} - ${cleanPin}`;
    }

    let finalLat: number | null =
      latitude.trim() !== "" && Number.isFinite(Number(latitude)) ? Number(latitude) : null;
    let finalLng: number | null =
      longitude.trim() !== "" && Number.isFinite(Number(longitude)) ? Number(longitude) : null;
    let shouldClearCoords = false;

    setLocSaving(true);
    try {
      // If the user typed a manual location without GPS/preset, geocode it via Nominatim;
      // if no match is found, clear stale coordinates so distance filtering stays honest.
      if (locationSource === "manual") {
        const query = [cleanVillage || cleanAddress, cleanDistrict, cleanState, cleanPin, "India"]
          .filter(Boolean)
          .join(", ");
        try {
          const controller = new AbortController();
          const timeoutId = setTimeout(() => controller.abort(), 7000);
          const geoRes = await fetch(
            `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`,
            { signal: controller.signal, headers: { Accept: "application/json" } }
          );
          clearTimeout(timeoutId);
          if (geoRes.ok) {
            const matches = (await geoRes.json()) as Array<{ lat: string; lon: string }>;
            if (matches.length > 0) {
              finalLat = Number(Number(matches[0].lat).toFixed(6));
              finalLng = Number(Number(matches[0].lon).toFixed(6));
            } else {
              finalLat = null;
              finalLng = null;
              shouldClearCoords = true;
            }
          } else {
            finalLat = null;
            finalLng = null;
            shouldClearCoords = true;
          }
        } catch {
          finalLat = null;
          finalLng = null;
          shouldClearCoords = true;
        }
      }

      await apiFetch("/auth/me", {
        method: "PUT",
        body: JSON.stringify({
          fullName: fullName.trim() || undefined,
          address: finalAddress,
          latitude: shouldClearCoords ? undefined : (finalLat ?? undefined),
          longitude: shouldClearCoords ? undefined : (finalLng ?? undefined),
          clearCoordinates: shouldClearCoords || undefined,
          farmName: isFarmer ? farmName.trim() || undefined : undefined,
          village: isFarmer ? cleanVillage : undefined,
          district: isFarmer ? cleanDistrict : undefined,
          state: isFarmer ? cleanState : undefined,
        }),
      });

      await refreshUser();
      setLocationSource("saved");
      setLocSuccess(
        shouldClearCoords
          ? "Location saved! We couldn't map exact GPS coordinates for this text, so previous coordinates were cleared."
          : "Location saved successfully!"
      );
    } catch (err) {
      setLocError(err instanceof Error ? err.message : "Failed to save location.");
    } finally {
      setLocSaving(false);
    }
  };

  const applyPreset = (preset: (typeof CITY_PRESETS)[number]) => {
    setLocError(null);
    setLocSuccess(null);
    const [cityPart, stateRaw] = preset.label.split(" (");
    const detectedState = stateRaw?.replace(")", "") === "AP" ? "Andhra Pradesh" : "Telangana";
    setLatitude(String(preset.lat));
    setLongitude(String(preset.lng));
    if (!address.trim()) setAddress(`${cityPart}, ${detectedState}`);
    if (isFarmer) {
      setVillage(cityPart.split(" / ")[0]);
      setDistrict(cityPart.split(" / ").pop() ?? cityPart);
      setStateName(detectedState);
    }
    setLocationSource("preset");
  };

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold text-emerald-950">{t("title")}</h1>
        <button
          type="button"
          onClick={() => {
            logout();
            router.push("/");
          }}
          className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 text-xs font-bold text-stone-700 hover:bg-stone-50"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>

      {/* Account & Profile Info Card */}
      <form
        onSubmit={handleSaveProfile}
        className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-emerald-50 p-3.5 text-sm">
          <div>
            <div className="font-bold text-emerald-950">{user.maskedPhone}</div>
            <div className="text-xs font-semibold text-emerald-800">{user.role}</div>
          </div>
          <LanguageSwitcher compact />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-bold text-stone-700">{t("name")}</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="min-h-[46px] w-full rounded-xl border border-stone-300 px-3 text-sm focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
            />
          </div>
          {isFarmer && (
            <div>
              <label className="mb-1 block text-sm font-bold text-stone-700">
                {t("farmName")}
              </label>
              <input
                value={farmName}
                onChange={(e) => setFarmName(e.target.value)}
                className="min-h-[46px] w-full rounded-xl border border-stone-300 px-3 text-sm focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
              />
            </div>
          )}
        </div>

        {profileMsg && (
          <div
            className={`flex items-center gap-2 rounded-xl p-3 text-sm font-semibold ${
              profileMsg.type === "ok"
                ? "bg-emerald-50 text-emerald-900"
                : "bg-rose-50 text-rose-800"
            }`}
          >
            {profileMsg.type === "ok" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0" />
            )}
            {profileMsg.text}
          </div>
        )}

        <button
          type="submit"
          disabled={profileSaving}
          className="inline-flex min-h-[46px] items-center gap-2 rounded-xl border border-emerald-900 bg-white px-5 text-sm font-bold text-emerald-900 transition hover:bg-emerald-50 disabled:opacity-60"
        >
          {profileSaving && <Loader2 className="h-4 w-4 animate-spin" />}
          {t("save")}
        </button>
      </form>

      {/* Dedicated Location Card */}
      <form
        onSubmit={handleSaveLocation}
        className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-extrabold text-emerald-950">
              <MapPin className="h-5 w-5 text-orange-600" />
              {isFarmer ? "Farm Location" : "Saved Location"}
            </h2>
            <p className="mt-0.5 text-xs text-stone-500">
              Update automatically via GPS or type your address manually below.
            </p>
          </div>
          <button
            type="button"
            onClick={handleUseCurrentLocation}
            disabled={locating}
            className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 text-sm font-bold text-white shadow-xs transition hover:bg-orange-700 disabled:opacity-70"
          >
            {locating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Detecting GPS...
              </>
            ) : (
              <>
                <LocateFixed className="h-4 w-4" />
                Use Current Location
              </>
            )}
          </button>
        </div>

        {/* Currently Saved Location Summary */}
        <div className="rounded-xl border border-emerald-200/80 bg-emerald-50/70 p-3.5 text-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wide text-emerald-900">
              Currently Saved Location
            </span>
            {savedMapUrl && (
              <a
                href={savedMapUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 hover:underline"
              >
                View on Maps
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
          <p className="mt-1 font-semibold text-stone-900">
            {user.address ||
              (isFarmer && user.farmerProfile
                ? `${user.farmerProfile.village}, ${user.farmerProfile.district}, ${user.farmerProfile.state}`
                : "No address saved yet")}
          </p>
          {isFarmer && user.farmerProfile && (
            <p className="mt-0.5 text-xs text-stone-600">
              Village: {user.farmerProfile.village} · District: {user.farmerProfile.district} ·{" "}
              State: {user.farmerProfile.state}
            </p>
          )}
          <p className="mt-1 text-xs font-medium text-emerald-900/80">
            Coordinates:{" "}
            {user.latitude != null && user.longitude != null
              ? `${user.latitude.toFixed(4)}, ${user.longitude.toFixed(4)}`
              : "Not pinned yet"}
          </p>
        </div>

        {/* Editable Location Fields */}
        <div className="space-y-3">
          <div>
            <label className="mb-1 block text-sm font-bold text-stone-700">
              {t("address")} / Street / Landmark <span className="text-rose-600">*</span>
            </label>
            <textarea
              rows={2}
              value={address}
              onChange={(e) => {
                setAddress(e.target.value);
                if (locationSource === "saved") setLocationSource("manual");
              }}
              placeholder="e.g., Medchal Farm Road, Near Water Tank"
              className="w-full rounded-xl border border-stone-300 p-3 text-sm focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-bold text-stone-700">
                {t("village")} {isFarmer && <span className="text-rose-600">*</span>}
              </label>
              <input
                value={village}
                onChange={(e) => {
                  setVillage(e.target.value);
                  setLocationSource("manual");
                }}
                placeholder="e.g., Medchal"
                className="min-h-[46px] w-full rounded-xl border border-stone-300 px-3 text-sm focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold text-stone-700">
                {t("district")} {isFarmer && <span className="text-rose-600">*</span>}
              </label>
              <input
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  setLocationSource("manual");
                }}
                placeholder="e.g., Medchal-Malkajgiri"
                className="min-h-[46px] w-full rounded-xl border border-stone-300 px-3 text-sm focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold text-stone-700">
                State {isFarmer && <span className="text-rose-600">*</span>}
              </label>
              <input
                value={stateName}
                onChange={(e) => {
                  setStateName(e.target.value);
                  setLocationSource("manual");
                }}
                placeholder="e.g., Telangana"
                className="min-h-[46px] w-full rounded-xl border border-stone-300 px-3 text-sm focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold text-stone-700">
                Pincode <span className="text-xs font-normal text-stone-400">(optional)</span>
              </label>
              <input
                inputMode="numeric"
                maxLength={6}
                value={pincode}
                onChange={(e) => {
                  setPincode(e.target.value.replace(/\D/g, ""));
                  setLocationSource("manual");
                }}
                placeholder="e.g., 501401"
                className="min-h-[46px] w-full rounded-xl border border-stone-300 px-3 text-sm focus:border-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
              />
            </div>
          </div>

          {/* Coordinates preview */}
          <div className="rounded-xl bg-stone-50 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-bold text-stone-600">GPS Coordinates</span>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                  locationSource === "gps"
                    ? "bg-orange-100 text-orange-800"
                    : locationSource === "preset"
                    ? "bg-blue-100 text-blue-800"
                    : locationSource === "manual"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {locationSource === "gps"
                  ? "GPS Captured (unsaved)"
                  : locationSource === "preset"
                  ? "Preset Selected (unsaved)"
                  : locationSource === "manual"
                  ? "Will geocode on save"
                  : "Saved"}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                step="0.0001"
                placeholder="Latitude"
                value={latitude}
                onChange={(e) => {
                  setLatitude(e.target.value);
                  setLocationSource("preset");
                }}
                className="min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 text-xs font-medium"
              />
              <input
                type="number"
                step="0.0001"
                placeholder="Longitude"
                value={longitude}
                onChange={(e) => {
                  setLongitude(e.target.value);
                  setLocationSource("preset");
                }}
                className="min-h-[42px] rounded-xl border border-stone-300 bg-white px-3 text-xs font-medium"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {CITY_PRESETS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => applyPreset(c)}
                  className="rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:border-emerald-700 hover:bg-emerald-50"
                >
                  {c.label.split(" ")[0]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Inline Error / Success Feedback */}
        {locError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{locError}</span>
          </div>
        )}

        {locSuccess && (
          <div
            role="status"
            className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm font-semibold text-emerald-900"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <span>{locSuccess}</span>
          </div>
        )}

        <button
          type="submit"
          disabled={locSaving || locating}
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-xl bg-emerald-900 text-sm font-extrabold text-white shadow-xs transition hover:bg-emerald-800 disabled:opacity-60"
        >
          {locSaving ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Saving Location...
            </>
          ) : (
            <>
              <Save className="h-4 w-4" />
              Save Location
            </>
          )}
        </button>
      </form>
    </div>
  );
}
