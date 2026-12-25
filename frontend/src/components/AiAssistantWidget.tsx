"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Filter,
  MapPin,
  MessageCircle,
  Mic,
  Send,
  Sparkles,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import {
  createWelcomeMessage,
  fetchAssistantReply,
  formatTimeNow,
  type ChatMessage,
} from "@/lib/aiAssistantService";
import { formatInr, getCropName } from "@/lib/utils";

const STORAGE_KEY = "kd_ai_chat_v2";
const VOICE_PREF_KEY = "kd_ai_voice_reply";
const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=200&q=60";

type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  onresult: ((e: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
  start: () => void;
  stop: () => void;
};

export function AiAssistantWidget() {
  const pathname = usePathname();
  const { user, locale } = useAuth();

  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  // Voice input / output state
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const ctx = {
    role: user?.role ?? null,
    fullName: user?.fullName || null,
    latitude: user?.latitude ?? null,
    longitude: user?.longitude ?? null,
    locale,
    pathname,
  };

  // Restore chat & voice preference from sessionStorage
  useEffect(() => {
    try {
      const voicePref = sessionStorage.getItem(VOICE_PREF_KEY);
      if (voicePref === "true") setVoiceReplyEnabled(true);

      const saved = sessionStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ChatMessage[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
          setHydrated(true);
          return;
        }
      }
    } catch {
      // ignore invalid storage
    }
    setMessages([createWelcomeMessage(ctx)]);
    setHydrated(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!hydrated || messages.length === 0) return;
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)));
    } catch {
      // ignore quota
    }
  }, [messages, hydrated]);

  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
      inputRef.current?.focus();
    }
  }, [messages, thinking, open]);

  // Clean up speech recognition / synthesis on unmount
  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const speakText = useCallback(
    (text: string) => {
      if (!voiceReplyEnabled) return;
      if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        const langTag = locale === "te" ? "te-IN" : locale === "ta" ? "ta-IN" : "en-IN";
        utter.lang = langTag;
        const voices = window.speechSynthesis.getVoices();
        const match = voices.find((v) => v.lang.toLowerCase().startsWith(locale));
        if (match) utter.voice = match;
        utter.onstart = () => setSpeaking(true);
        utter.onend = () => setSpeaking(false);
        utter.onerror = () => setSpeaking(false);
        window.speechSynthesis.speak(utter);
      } catch {
        setSpeaking(false);
      }
    },
    [voiceReplyEnabled, locale]
  );

  const toggleVoiceReply = () => {
    const next = !voiceReplyEnabled;
    setVoiceReplyEnabled(next);
    if (!next) stopSpeaking();
    try {
      sessionStorage.setItem(VOICE_PREF_KEY, String(next));
    } catch {
      // ignore
    }
  };

  const toggleListening = () => {
    setVoiceError(null);
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }

    const SpeechRec =
      typeof window !== "undefined"
        ? ((window as unknown as Record<string, unknown>).SpeechRecognition ||
            (window as unknown as Record<string, unknown>).webkitSpeechRecognition)
        : null;

    if (!SpeechRec) {
      setVoiceError(
        "Voice input is not supported in this browser. Try Chrome/Edge on desktop or Android, or type your question below."
      );
      return;
    }

    try {
      stopSpeaking();
      const rec = new (SpeechRec as new () => SpeechRecognitionLike)();
      rec.lang = locale === "te" ? "te-IN" : locale === "ta" ? "ta-IN" : "en-IN";
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      rec.onstart = () => setListening(true);
      rec.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      rec.onerror = (ev) => {
        setListening(false);
        recognitionRef.current = null;
        if (ev.error === "not-allowed" || ev.error === "service-not-allowed") {
          setVoiceError(
            "Microphone permission was denied. Please allow mic access in your browser settings or type your question."
          );
        } else if (ev.error === "no-speech") {
          setVoiceError("No speech detected. Tap the mic and try speaking again.");
        } else {
          setVoiceError("Could not capture audio right now. Please type your query instead.");
        }
      };
      rec.onresult = (ev) => {
        let combined = "";
        for (let i = 0; i < ev.results.length; i++) {
          combined += ev.results[i][0].transcript;
        }
        if (combined.trim()) setInput(combined.trim());
      };
      recognitionRef.current = rec;
      rec.start();
    } catch {
      setListening(false);
      setVoiceError("Unable to start the microphone. Please type your question below.");
    }
  };

  const sendMessage = async (textOverride?: string) => {
    const trimmed = (textOverride ?? input).trim();
    if (!trimmed || thinking) return;

    if (listening) recognitionRef.current?.stop();
    setVoiceError(null);

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: trimmed,
      timestamp: formatTimeNow(),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!textOverride) setInput("");
    setThinking(true);

    try {
      const reply = await fetchAssistantReply(trimmed, ctx);
      const botMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        sender: "assistant",
        text: reply.text,
        timestamp: formatTimeNow(),
        actions: reply.actions,
        suggestions: reply.suggestions,
        products: reply.products,
      };
      setMessages((prev) => [...prev, botMsg]);
      speakText(reply.spokenText ?? reply.text);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          sender: "assistant",
          text: "Sorry, I couldn't process that right now. Please try again.",
          timestamp: formatTimeNow(),
        },
      ]);
    } finally {
      setThinking(false);
    }
  };

  const handleClear = () => {
    stopSpeaking();
    setVoiceError(null);
    const welcome = createWelcomeMessage(ctx);
    setMessages([welcome]);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify([welcome]));
    } catch {
      // ignore
    }
  };

  return (
    <>
      {/* Chat Panel */}
      {open && (
        <section
          role="dialog"
          aria-label="KisanDirect AI Assistant"
          className="fixed inset-x-3 bottom-20 z-50 flex max-h-[75vh] flex-col overflow-hidden rounded-3xl border border-emerald-900/15 bg-[#fafaf7] shadow-2xl sm:inset-x-auto sm:bottom-24 sm:right-6 sm:h-[560px] sm:max-h-[80vh] sm:w-[395px]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 bg-emerald-900 px-3.5 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <span className="relative flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
                <Sparkles className="h-5 w-5 text-amber-300" />
                <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full border-2 border-emerald-900 bg-emerald-400" />
              </span>
              <div className="leading-tight">
                <div className="text-sm font-extrabold">KisanDirect Assistant</div>
                <div className="text-[11px] text-emerald-100">
                  {speaking ? "Speaking..." : listening ? "Listening..." : "Live crop search & help"}
                </div>
              </div>
            </div>
            <div className="flex items-center gap-1">
              {speaking && (
                <button
                  type="button"
                  onClick={stopSpeaking}
                  title="Stop speaking"
                  aria-label="Stop speaking"
                  className="inline-flex h-8 items-center gap-1 rounded-full bg-rose-600 px-2.5 text-[11px] font-bold text-white transition hover:bg-rose-700"
                >
                  <Square className="h-3 w-3 fill-white" />
                  Stop
                </button>
              )}
              <button
                type="button"
                onClick={toggleVoiceReply}
                title={voiceReplyEnabled ? "Disable Voice Reply" : "Enable Voice Reply"}
                aria-label={voiceReplyEnabled ? "Disable Voice Reply" : "Enable Voice Reply"}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-full transition ${
                  voiceReplyEnabled
                    ? "bg-amber-400 text-emerald-950"
                    : "text-emerald-100 hover:bg-white/15 hover:text-white"
                }`}
              >
                {voiceReplyEnabled ? (
                  <Volume2 className="h-4 w-4" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>
              <button
                type="button"
                onClick={handleClear}
                title="Clear Chat"
                aria-label="Clear Chat"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-emerald-100 transition hover:bg-white/15 hover:text-white"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setOpen(false);
                }}
                title="Close Assistant"
                aria-label="Close Assistant"
                className="inline-flex h-8 w-8 items-center justify-center rounded-full text-emerald-100 transition hover:bg-white/15 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
            {messages.map((msg) => {
              const isUser = msg.sender === "user";
              return (
                <div key={msg.id} className="space-y-2">
                  <div className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}>
                    <div
                      className={`max-w-[88%] whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed shadow-xs ${
                        isUser
                          ? "rounded-br-sm bg-emerald-900 text-white"
                          : "rounded-bl-sm border border-stone-200 bg-white text-stone-800"
                      }`}
                    >
                      {msg.text}
                    </div>
                    <span className="mt-1 px-1 text-[10px] font-medium text-stone-400">
                      {msg.timestamp}
                    </span>
                  </div>

                  {/* Compact Live Product Result Cards */}
                  {!isUser && msg.products && msg.products.length > 0 && (
                    <div className="space-y-2 pl-1">
                      {msg.products.map((p) => {
                        const cropName = getCropName(p, locale);
                        return (
                          <Link
                            key={`${msg.id}-${p.id}`}
                            href={`/products/${p.id}`}
                            onClick={() => {
                              if (window.innerWidth < 640) setOpen(false);
                            }}
                            className="flex items-center gap-2.5 rounded-2xl border border-stone-200 bg-white p-2 shadow-xs transition hover:border-emerald-700 hover:bg-emerald-50/40"
                          >
                            <img
                              src={p.imageUrls?.[0] || FALLBACK_IMG}
                              alt={cropName}
                              loading="lazy"
                              className="h-14 w-14 shrink-0 rounded-xl object-cover bg-stone-100"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-1">
                                <span className="truncate text-xs font-extrabold text-stone-900">
                                  {cropName}
                                </span>
                                {p.farmerVerificationStatus === "VERIFIED" && (
                                  <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
                                )}
                              </div>
                              <div className="truncate text-[11px] text-stone-600">
                                {p.farmName} · {p.village || p.district}
                              </div>
                              <div className="mt-0.5 flex items-center gap-2 text-xs">
                                <span className="font-extrabold text-emerald-950">
                                  {formatInr(p.retailPrice)}/{p.unit}
                                </span>
                                {p.distanceKm != null && (
                                  <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-orange-700">
                                    <MapPin className="h-3 w-3" />
                                    {p.distanceKm} km
                                  </span>
                                )}
                              </div>
                            </div>
                            <span className="shrink-0 rounded-lg bg-emerald-900 px-2.5 py-1.5 text-[11px] font-bold text-white">
                              View
                            </span>
                          </Link>
                        );
                      })}
                    </div>
                  )}

                  {/* Action Links (e.g. Apply filters to page) */}
                  {!isUser && msg.actions && msg.actions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pl-1">
                      {msg.actions.map((act) => (
                        <Link
                          key={`${msg.id}-${act.href}-${act.label}`}
                          href={act.href}
                          onClick={() => {
                            if (window.innerWidth < 640 || act.kind === "filter") setOpen(false);
                          }}
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold text-white shadow-xs transition ${
                            act.kind === "filter"
                              ? "bg-emerald-900 hover:bg-emerald-800"
                              : "bg-orange-600 hover:bg-orange-700"
                          }`}
                        >
                          {act.kind === "filter" && <Filter className="h-3 w-3" />}
                          {act.label}
                          <ArrowRight className="h-3 w-3" />
                        </Link>
                      ))}
                    </div>
                  )}

                  {/* Quick-action Suggestion Chips */}
                  {!isUser && msg.suggestions && msg.suggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pl-1">
                      {msg.suggestions.map((chip) => (
                        <button
                          key={`${msg.id}-${chip}`}
                          type="button"
                          onClick={() => sendMessage(chip)}
                          disabled={thinking}
                          className="rounded-full border border-emerald-800/20 bg-emerald-50 px-3 py-1.5 text-left text-xs font-semibold text-emerald-950 transition hover:border-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                        >
                          {chip}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {thinking && (
              <div className="flex items-start">
                <div className="inline-flex items-center gap-1 rounded-2xl rounded-bl-sm border border-stone-200 bg-white px-4 py-3 shadow-xs">
                  <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-800 [animation-delay:-0.3s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-800 [animation-delay:-0.15s]" />
                  <span className="h-2 w-2 animate-bounce rounded-full bg-emerald-800" />
                </div>
              </div>
            )}
            <div ref={endRef} />
          </div>

          {/* Inline voice status / error */}
          {(listening || voiceError) && (
            <div
              className={`border-t px-3.5 py-2 text-xs font-semibold ${
                listening
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-amber-200 bg-amber-50 text-amber-900"
              }`}
            >
              {listening
                ? "Listening... speak your crop, location, or price query (tap mic to stop)."
                : voiceError}
            </div>
          )}

          {/* Input Bar with Mic + Send */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2 border-t border-stone-200 bg-white p-2.5"
          >
            <button
              type="button"
              onClick={toggleListening}
              title={listening ? "Stop listening" : "Speak your query"}
              aria-label={listening ? "Stop listening" : "Speak your query"}
              className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition ${
                listening
                  ? "animate-pulse bg-rose-600 text-white shadow-sm"
                  : "border border-stone-300 bg-stone-50 text-emerald-900 hover:bg-emerald-50"
              }`}
            >
              <Mic className="h-4 w-4" />
            </button>
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={listening ? "Listening..." : "Ask or say 'Tomatoes under ₹40'..."}
              className="min-h-[44px] flex-1 rounded-full border border-stone-300 bg-stone-50 px-4 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-800/20"
            />
            <button
              type="submit"
              disabled={!input.trim() || thinking}
              aria-label="Send message"
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-orange-600 text-white shadow-xs transition hover:bg-orange-700 disabled:bg-stone-300 disabled:text-stone-500"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
      )}

      {/* Floating Action Button */}
      <div className="fixed bottom-20 right-4 z-50 flex items-center gap-2 md:bottom-6 md:right-6">
        {!open && (
          <span className="pointer-events-none hidden rounded-full border border-stone-200 bg-white px-3 py-1.5 text-xs font-bold text-emerald-950 shadow-md sm:inline-block">
            Ask AI Assistant
          </span>
        )}
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label={open ? "Close AI Assistant" : "Ask AI Assistant"}
          title={open ? "Close AI Assistant" : "Ask AI Assistant"}
          className="relative flex h-14 w-14 items-center justify-center rounded-full bg-emerald-900 text-white shadow-lg ring-2 ring-white transition hover:scale-105 hover:bg-emerald-800 active:scale-95"
        >
          {open ? (
            <X className="h-6 w-6" />
          ) : (
            <>
              <MessageCircle className="h-6 w-6" />
              <Sparkles className="absolute right-2.5 top-2.5 h-3.5 w-3.5 text-amber-300" />
            </>
          )}
          {!open && (
            <span className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full border-2 border-white bg-orange-500" />
          )}
        </button>
      </div>
    </>
  );
}
