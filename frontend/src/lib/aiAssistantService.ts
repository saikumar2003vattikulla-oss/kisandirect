import { apiFetch } from "./api";
import type {
  AppLocale,
  PageResponse,
  Product,
  ProductCategory,
  UserRole,
} from "./types";
import { CITY_PRESETS, formatInr, getCropName } from "./utils";

export interface AssistantAction {
  label: string;
  href: string;
  kind?: "primary" | "filter";
}

export interface ChatMessage {
  id: string;
  sender: "user" | "assistant";
  text: string;
  timestamp: string;
  actions?: AssistantAction[];
  suggestions?: string[];
  products?: Product[];
}

export interface AssistantContext {
  role?: UserRole | null;
  fullName?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  locale: AppLocale;
  pathname: string;
}

export interface AssistantReply {
  text: string;
  actions?: AssistantAction[];
  suggestions?: string[];
  products?: Product[];
  spokenText?: string;
}

export interface ParsedSearchFilters {
  query?: string;
  category?: ProductCategory;
  cityLabel?: string;
  lat?: number;
  lng?: number;
  radiusKm?: number;
  maxPrice?: number;
  sort?: "distance_asc" | "price_asc" | "price_desc" | "rating_desc";
  isProductQuery: boolean;
}

const CROP_KEYWORDS: Array<{ terms: string[]; query: string; category?: ProductCategory }> = [
  { terms: ["tomato", "tomatoes", "టమాట", "టమాటా", "தக்காளி"], query: "tomato", category: "VEGETABLES" },
  { terms: ["onion", "onions", "ఉల్లి", "வெங்காயம்"], query: "onion", category: "VEGETABLES" },
  { terms: ["chilli", "chillies", "chili", "mirchi", "మిర్చి", "மிளகாய்"], query: "chilli" },
  { terms: ["spinach", "palak", "పాలకూర", "பசலை"], query: "spinach", category: "VEGETABLES" },
  { terms: ["brinjal", "eggplant", "vankaya", "వంకాయ", "கத்தரி"], query: "brinjal", category: "VEGETABLES" },
  { terms: ["coriander", "kothimeera", "కొత్తిమీర", "கொத்தமல்லி"], query: "coriander", category: "VEGETABLES" },
  { terms: ["rice", "sona masoori", "బియ్యం", "அரிசி"], query: "rice", category: "GRAINS" },
  { terms: ["millet", "korralu", "కొర్రలు", "தினை"], query: "millet", category: "GRAINS" },
  { terms: ["toor dal", "red gram", "కంది", "துவரம்"], query: "toor", category: "PULSES" },
  { terms: ["moong", "green gram", "పెసలు", "பச்சை பயறு"], query: "moong", category: "PULSES" },
  { terms: ["dal", "lentil", "పప్పు", "பருப்பு"], query: "dal", category: "PULSES" },
  { terms: ["banana", "bananas", "robusta", "అరటి", "வாழை"], query: "banana", category: "OTHERS" },
];

const CATEGORY_KEYWORDS: Array<{ terms: string[]; category: ProductCategory }> = [
  { terms: ["vegetable", "vegetables", "veggie", "veggies", "కూరగాయ", "காய்கறி"], category: "VEGETABLES" },
  { terms: ["pulse", "pulses", "పప్పు ధాన్యాలు", "பருப்பு வகை"], category: "PULSES" },
  { terms: ["grain", "grains", "cereal", "ధాన్యాలు", "தானிய"], category: "GRAINS" },
];

const LOCATION_ALIASES: Array<{ terms: string[]; presetIndex: number; label: string }> = [
  { terms: ["hyderabad", "hyd", "banjara", "gachibowli", "హైదరాబాద్", "ஹைதராபாத்"], presetIndex: 0, label: "Hyderabad (Telangana)" },
  { terms: ["medchal", "మెడ్చల్"], presetIndex: 1, label: "Medchal (Telangana)" },
  { terms: ["hayathnagar", "ranga reddy", "lb nagar"], presetIndex: 0, label: "Hyderabad (Telangana)" },
  { terms: ["warangal", "enumamula", "వరంగల్"], presetIndex: 2, label: "Warangal (Telangana)" },
  { terms: ["vijayawada", "kankipadu", "ntr", "విజయవాడ"], presetIndex: 3, label: "Vijayawada (AP)" },
  { terms: ["guntur", "tenali", "గుంటూరు", "తెనాలి", "குண்டூர்"], presetIndex: 4, label: "Guntur / Tenali (AP)" },
  { terms: ["kurnool", "nandyal", "కర్నూలు"], presetIndex: 5, label: "Kurnool (AP)" },
];

export function getInitialSuggestions(role?: UserRole | null): string[] {
  if (role === "FARMER") {
    return [
      "Tomatoes under ₹40",
      "How do I list crops by voice?",
      "How do I update my farm location?",
      "How do I manage incoming orders?",
    ];
  }
  return [
    "Tomatoes under ₹40",
    "Crops near Medchal",
    "Cheapest vegetables",
    "Rice near Vijayawada",
  ];
}

export function formatTimeNow(): string {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

export function createWelcomeMessage(ctx: AssistantContext): ChatMessage {
  const greeting = ctx.fullName
    ? `Namaste ${ctx.fullName}! I'm the KisanDirect Assistant.`
    : "Namaste! I'm the KisanDirect Assistant.";

  return {
    id: "welcome",
    sender: "assistant",
    text: `${greeting} Ask or speak to search real crops, filter by location or price (e.g., "Tomatoes under ₹40 near Hyderabad"), or get help using the app.`,
    timestamp: formatTimeNow(),
    suggestions: getInitialSuggestions(ctx.role),
  };
}

/**
 * Parses natural-language queries for combined Crop, Location, Price, and Sort filters.
 */
export function parseProductQuery(rawQuery: string, ctx: AssistantContext): ParsedSearchFilters {
  const q = rawQuery.toLowerCase().trim();
  const result: ParsedSearchFilters = { isProductQuery: false };

  // Avoid hijacking "how do I..." / profile / voice-draft / order help questions
  const isHelpQuestion =
    /\b(how do i|how to|how does|voice draft|speak to list|profile|login|otp|demo account|password|review|rating|complaint|verify|admin|pwa|install|language|telugu|tamil|cancel|track|incoming order|update my|refund|razorpay)\b/.test(
      q
    );
  if (isHelpQuestion) return result;

  // 1. Crop / product keyword
  for (const item of CROP_KEYWORDS) {
    if (item.terms.some((term) => q.includes(term))) {
      result.query = item.query;
      result.isProductQuery = true;
      break;
    }
  }

  // 2. Category keyword (only if no narrower crop was matched)
  if (!result.query) {
    for (const item of CATEGORY_KEYWORDS) {
      if (item.terms.some((term) => q.includes(term))) {
        result.category = item.category;
        result.isProductQuery = true;
        break;
      }
    }
  }

  // 3. Location keyword
  for (const loc of LOCATION_ALIASES) {
    if (loc.terms.some((term) => q.includes(term))) {
      const preset = CITY_PRESETS[loc.presetIndex];
      result.cityLabel = loc.label;
      result.lat = preset.lat;
      result.lng = preset.lng;
      result.radiusKm = 60;
      result.isProductQuery = true;
      break;
    }
  }

  if (!result.cityLabel && /\b(near me|nearby|closest|around me)\b/.test(q)) {
    result.lat = ctx.latitude ?? 17.385;
    result.lng = ctx.longitude ?? 78.4867;
    result.radiusKm = 60;
    result.cityLabel = "your area";
    result.isProductQuery = true;
  }

  // 4. Price cap ("under ₹40", "below 50", "less than 35", "max 100", "within 60 rupees")
  const priceMatch = q.match(
    /(?:under|below|less than|max|upto|up to|within|cheaper than|<=?)\s*(?:₹|rs\.?|inr)?\s*(\d+(?:\.\d+)?)/i
  );
  if (priceMatch) {
    result.maxPrice = Number(priceMatch[1]);
    result.isProductQuery = true;
  }

  // 5. Sort intent
  if (/\b(cheapest|lowest price|low price|budget|affordable|least expensive|sort by price)\b/.test(q)) {
    result.sort = "price_asc";
    result.isProductQuery = true;
  } else if (/\b(highest price|most expensive|premium)\b/.test(q)) {
    result.sort = "price_desc";
    result.isProductQuery = true;
  } else if (/\b(best rated|top rated|highest rated|rating)\b/.test(q)) {
    result.sort = "rating_desc";
    result.isProductQuery = true;
  } else if (result.lat != null && result.lng != null) {
    result.sort = "distance_asc";
  }

  // General browsing phrases like "show crops", "available produce", "what do you have"
  if (
    !result.isProductQuery &&
    /\b(show|find|search|available|list|have|any|buy)\b.*\b(crop|crops|produce|farm|farms|item|items|food|harvest)\b/.test(
      q
    )
  ) {
    result.isProductQuery = true;
  }

  return result;
}

function buildFilterUrl(filters: ParsedSearchFilters): string {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.category) params.set("category", filters.category);
  if (filters.lat != null && filters.lng != null) {
    params.set("lat", String(filters.lat));
    params.set("lng", String(filters.lng));
    params.set("radiusKm", String(filters.radiusKm ?? 60));
    if (filters.cityLabel && filters.cityLabel !== "your area") {
      params.set("city", filters.cityLabel);
    }
  } else {
    params.set("radiusKm", "500");
  }
  if (filters.sort) params.set("sort", filters.sort);
  if (filters.maxPrice != null) params.set("maxPrice", String(filters.maxPrice));
  return `/?${params.toString()}`;
}

async function runLiveProductSearch(
  filters: ParsedSearchFilters,
  ctx: AssistantContext
): Promise<AssistantReply> {
  try {
    const apiParams = new URLSearchParams();
    if (filters.query) apiParams.set("q", filters.query);
    if (filters.category) apiParams.set("category", filters.category);
    if (filters.lat != null && filters.lng != null) {
      apiParams.set("lat", String(filters.lat));
      apiParams.set("lng", String(filters.lng));
      if (filters.radiusKm) apiParams.set("radiusKm", String(filters.radiusKm));
    }
    apiParams.set("sort", filters.sort ?? (filters.lat != null ? "distance_asc" : "price_asc"));
    apiParams.set("size", "24");

    const data = await apiFetch<PageResponse<Product>>(`/products?${apiParams.toString()}`);
    let matches = data.content ?? [];

    if (filters.maxPrice != null) {
      matches = matches.filter((p) => Number(p.retailPrice) <= filters.maxPrice!);
    }

    const filterSummaryParts: string[] = [];
    if (filters.query) filterSummaryParts.push(`"${filters.query}"`);
    if (filters.category) filterSummaryParts.push(filters.category.toLowerCase());
    if (filters.cityLabel) filterSummaryParts.push(`near ${filters.cityLabel}`);
    if (filters.maxPrice != null) filterSummaryParts.push(`under ${formatInr(filters.maxPrice)}`);
    if (filters.sort === "price_asc") filterSummaryParts.push("lowest price first");
    if (filters.sort === "rating_desc") filterSummaryParts.push("highest rated");
    const summary = filterSummaryParts.length > 0 ? filterSummaryParts.join(" · ") : "all crops";

    const filterUrl = buildFilterUrl(filters);

    if (matches.length === 0) {
      const relaxSuggestions: string[] = [];
      if (filters.maxPrice != null) {
        relaxSuggestions.push(
          filters.query ? `${filters.query} under ₹${filters.maxPrice + 50}` : "Cheapest vegetables"
        );
      }
      if (filters.cityLabel) {
        relaxSuggestions.push(filters.query ? `Show all ${filters.query}` : "Show all crops");
      }
      relaxSuggestions.push("Tomatoes under ₹40", "Crops near Hyderabad");

      return {
        text: `I couldn't find live listings matching ${summary}. Try widening the location radius or increasing the price limit.`,
        spokenText: `I couldn't find any listings matching ${summary.replace(/·/g, ",")}. Try increasing the price limit or widening the distance.`,
        actions: [{ label: "Browse All Crops", href: "/?radiusKm=500" }],
        suggestions: Array.from(new Set(relaxSuggestions)).slice(0, 4),
      };
    }

    const top = matches.slice(0, 4);
    const first = top[0];
    const spokenFirst = `${getCropName(first, ctx.locale)} at ${Math.round(Number(first.retailPrice))} rupees per ${first.unit.toLowerCase()}`;

    return {
      text: `Found ${matches.length} live listing${matches.length === 1 ? "" : "s"} for ${summary}:`,
      spokenText: `Found ${matches.length} listing${matches.length === 1 ? "" : "s"}. Top match is ${spokenFirst} from ${first.farmName}.`,
      products: top,
      actions: [
        { label: "Apply these filters to page", href: filterUrl, kind: "filter" },
      ],
      suggestions: [
        "Cheapest vegetables",
        "Crops near Medchal",
        "Show all grains",
      ],
    };
  } catch {
    return {
      text: "I couldn't reach the live listings API right now. Please make sure the backend server is running and try again.",
      actions: [{ label: "Open Market", href: "/" }],
      suggestions: ["How do I find farms near me?", "How do I update my location?"],
    };
  }
}

function resolveHelpIntent(rawQuery: string, ctx: AssistantContext): AssistantReply {
  const q = rawQuery.toLowerCase().trim();

  if (/^(hi|hello|hey|namaste|vanakkam|namaskaram|good morning|good evening)\b/.test(q)) {
    return {
      text: "Hello! Try asking or speaking something like 'Tomatoes under ₹40', 'Crops near Medchal', or 'How do I update my location?'.",
      suggestions: getInitialSuggestions(ctx.role),
    };
  }

  if (
    q.includes("voice") ||
    q.includes("mic") ||
    q.includes("speak") ||
    q.includes("sarvam") ||
    q.includes("draft")
  ) {
    return {
      text: "To list produce by voice, open My Farm → tap 'Speak to List (AI)'. Tap the orange Mic button (English, Telugu & Tamil), type a phrase, or pick a sample chip, then hit 'Create Voice Draft'. You can preview and publish directly from the card or under 'My Listings'.",
      actions: [{ label: "Go to Farmer Dashboard", href: "/farmer" }],
      suggestions: ["How do I update my farm location?", "How do I manage incoming orders?"],
    };
  }

  if (
    q.includes("location") ||
    q.includes("gps") ||
    q.includes("address") ||
    q.includes("pincode") ||
    q.includes("village") ||
    q.includes("district") ||
    q.includes("permission")
  ) {
    return {
      text: "Open Profile Settings to update your location in two ways:\n1. Tap 'Use Current Location' to capture GPS coordinates and auto-fill your address.\n2. Type your Address, Village, District, State, and optional Pincode manually and click 'Save Location'.",
      actions: [{ label: "Go to Profile Settings", href: "/profile" }],
      suggestions: ["Crops near Hyderabad", "Tomatoes under ₹40"],
    };
  }

  if (q.includes("bulk") || q.includes("wholesale") || q.includes("moq") || q.includes("retailer")) {
    return {
      text: "Listings with wholesale rates show a 'Bulk rate' badge. Sign in with a Retailer account (demo: 9000022222, OTP 123456) and toggle 'Wholesale / Bulk' on the product page to order at bulk MOQ pricing.",
      actions: [
        { label: "Browse Market", href: "/" },
        { label: "Login / Switch Account", href: "/login" },
      ],
      suggestions: ["Cheapest vegetables", "Where are demo accounts?"],
    };
  }

  if (
    q.includes("order") ||
    q.includes("track") ||
    q.includes("cancel") ||
    q.includes("deliver") ||
    q.includes("pickup") ||
    q.includes("incoming")
  ) {
    if (ctx.role === "FARMER" || q.includes("incoming")) {
      return {
        text: "Go to My Farm → 'Incoming Orders' to confirm, mark Out for Delivery / Ready for Pickup, or complete orders, and open Google Maps directions to the buyer.",
        actions: [{ label: "Open Farmer Dashboard", href: "/farmer" }],
        suggestions: ["How do I list crops by voice?", "How do I update my farm location?"],
      };
    }
    return {
      text: "Open any produce listing to place a Delivery or Farm Pickup order. Track status, get Google Maps farm directions, cancel PENDING orders, or leave verified reviews in My Orders.",
      actions: [
        { label: "View My Orders", href: "/orders" },
        { label: "Browse Market", href: "/" },
      ],
      suggestions: ["Tomatoes under ₹40", "How do I leave a verified review?"],
    };
  }

  if (q.includes("review") || q.includes("rating") || q.includes("star") || q.includes("feedback")) {
    return {
      text: "Verified reviews unlock once an order is marked COMPLETED. Open My Orders and tap 'Rate & Review' (1–5 stars) to update the farmer's average rating.",
      actions: [{ label: "Go to My Orders", href: "/orders" }],
      suggestions: ["Best rated crops", "Crops near Hyderabad"],
    };
  }

  if (
    q.includes("login") ||
    q.includes("otp") ||
    q.includes("demo") ||
    q.includes("account") ||
    q.includes("contact") ||
    q.includes("phone") ||
    q.includes("seller")
  ) {
    return {
      text: "For privacy (DPDP Act), seller phone numbers are masked publicly (e.g., +91 ******1111). Local dev OTP is 123456. Demo accounts: Farmer 9848011111, Buyer 9000011111, Retailer 9000022222, Admin 9999900000.",
      actions: [{ label: "Go to Login", href: "/login" }],
      suggestions: ["Tomatoes under ₹40", "Crops near Medchal"],
    };
  }

  if (
    q.includes("language") ||
    q.includes("telugu") ||
    q.includes("tamil") ||
    q.includes("english") ||
    q.includes("pwa") ||
    q.includes("install")
  ) {
    return {
      text: "Switch languages anytime with the EN / తెలుగు / தமிழ் pill in the header. You can also install KisanDirect on your phone via 'Add to Home Screen'.",
      actions: [{ label: "Profile Settings", href: "/profile" }],
      suggestions: ["Tomatoes under ₹40", "Crops near Vijayawada"],
    };
  }

  if (q.includes("verify") || q.includes("admin") || q.includes("complaint") || q.includes("support") || q.includes("help")) {
    return {
      text: "Farmers are verified and complaints resolved in the Admin Console. For direct support, contact support@kisandirect.in.",
      actions: ctx.role === "ADMIN" ? [{ label: "Open Admin Console", href: "/admin" }] : [{ label: "Browse Market", href: "/" }],
      suggestions: getInitialSuggestions(ctx.role),
    };
  }

  return {
    text: "I didn't catch a specific crop, location, or help topic there. Try asking something like 'Tomatoes under ₹40', 'Crops near Medchal', 'Cheapest rice', or 'How do I update my location?'.",
    suggestions: getInitialSuggestions(ctx.role),
    actions: [
      { label: "Browse Market", href: "/" },
      { label: "Profile Settings", href: "/profile" },
    ],
  };
}

/**
 * Main entry point used by AiAssistantWidget.
 * Combines live backend crop/location/price filtering with grounded app help.
 * Easily swappable with an LLM / backend tool-calling API later.
 */
export async function fetchAssistantReply(
  query: string,
  ctx: AssistantContext
): Promise<AssistantReply> {
  const filters = parseProductQuery(query, ctx);
  if (filters.isProductQuery) {
    return runLiveProductSearch(filters, ctx);
  }
  await new Promise((resolve) => setTimeout(resolve, 250));
  return resolveHelpIntent(query, ctx);
}
