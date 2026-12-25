package com.kisandirect.common.integration;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Mock Sarvam AI adapter supporting English, Telugu, and Tamil keyword extraction.
 * Swap with real Sarvam AI REST client (STT/TTS + LLM tool-calling) when API key is configured.
 */
@Slf4j
@Service
public class MockSarvamVoiceAiService implements VoiceAiService {

    private static final Pattern NUMBER_PATTERN = Pattern.compile("(\\d+(?:\\.\\d+)?)");

    @Override
    public String speechToText(String audioBase64, String language) {
        log.info("[MOCK-SARVAM] STT invoked (lang={}, audioBytes={})",
                language, audioBase64 == null ? 0 : audioBase64.length());
        return switch (language == null ? "en" : language) {
            case "te" -> "50 కిలోల నాటు టమాటాలు కిలో 30 రూపాయలకు అమ్మకానికి";
            case "ta" -> "50 கிலோ நாட்டுத் தக்காளி கிலோ 30 ரூபாய்க்கு";
            default -> "50 kg fresh tomatoes at 30 rupees per kg";
        };
    }

    @Override
    public String textToSpeech(String text, String language) {
        log.info("[MOCK-SARVAM] TTS invoked (lang={}, chars={})", language, text.length());
        return null; // Returns presigned audio URL when live Sarvam TTS is enabled
    }

    @Override
    public ParsedListingDraft parseListingTranscript(String transcript, String language) {
        String lower = (transcript == null ? "" : transcript).toLowerCase(Locale.ROOT);
        BigDecimal qty = new BigDecimal("50");
        BigDecimal price = new BigDecimal("30");

        Matcher matcher = NUMBER_PATTERN.matcher(lower);
        if (matcher.find()) {
            qty = new BigDecimal(matcher.group(1));
        }
        if (matcher.find()) {
            price = new BigDecimal(matcher.group(1));
        }

        String cropEn = "Fresh Produce";
        String cropTe = "తాజా పంట";
        String cropTa = "புதிய விளைபொருள்";
        String category = "VEGETABLES";
        String unit = "KG";

        if (lower.contains("tomato") || lower.contains("టమాట") || lower.contains("தக்காளி")) {
            cropEn = "Country Tomatoes";
            cropTe = "నాటు టమాటాలు";
            cropTa = "நாட்டுத் தக்காளி";
            category = "VEGETABLES";
        } else if (lower.contains("onion") || lower.contains("ఉల్లి") || lower.contains("வெங்காயம்")) {
            cropEn = "Red Onions";
            cropTe = "ఉల్లిపాయలు";
            cropTa = "வெங்காயம்";
            category = "VEGETABLES";
        } else if (lower.contains("chilli") || lower.contains("మిర్చి") || lower.contains("மிளகாய்")) {
            cropEn = "Green Chillies";
            cropTe = "పచ్చి మిర్చి";
            cropTa = "பச்சை மிளகாய்";
            category = "VEGETABLES";
        } else if (lower.contains("rice") || lower.contains("బియ్యం") || lower.contains("அரிசி")) {
            cropEn = "Sona Masoori Rice";
            cropTe = "సోనా మసూరి బియ్యం";
            cropTa = "சோனா மசூரி அரிசி";
            category = "GRAINS";
        } else if (lower.contains("dal") || lower.contains("పప్పు") || lower.contains("பருப்பு")) {
            cropEn = "Toor Dal";
            cropTe = "కంది పప్పు";
            cropTa = "துவரம் பருப்பு";
            category = "PULSES";
        } else if (lower.contains("banana") || lower.contains("అరటి") || lower.contains("வாழை")) {
            cropEn = "Robusta Bananas";
            cropTe = "అరటి పండ్లు";
            cropTa = "வாழைப்பழம்";
            category = "OTHERS";
            unit = "DOZEN";
        }

        if (lower.contains("quintal") || lower.contains("క్వింటాల్") || lower.contains("குவிண்டால்")) {
            unit = "QUINTAL";
        } else if (lower.contains("bundle") || lower.contains("కట్ట") || lower.contains("கட்டு")) {
            unit = "BUNDLE";
        } else if (lower.contains("dozen") || lower.contains("డజన్") || lower.contains("டஜன்")) {
            unit = "DOZEN";
        }

        return new ParsedListingDraft(cropEn, cropTe, cropTa, category, qty, price, unit, transcript, 0.86);
    }

    @Override
    public VoiceIntentResult processCommand(String transcript, String language) {
        String lower = (transcript == null ? "" : transcript).toLowerCase(Locale.ROOT);
        if (lower.contains("order") || lower.contains("ఆర్డర్") || lower.contains("ஆர்டர்")) {
            String reply = switch (language == null ? "en" : language) {
                case "te" -> "మీ తాజా ఆర్డర్ల జాబితాను తనిఖీ చేస్తున్నాను.";
                case "ta" -> "உங்கள் சமீபத்திய ஆர்டர்களை சரிபார்க்கிறேன்.";
                default -> "Checking your recent incoming and placed orders.";
            };
            return new VoiceIntentResult("CHECK_ORDERS", "get_user_orders", reply, null, null);
        }
        if (lower.contains("price") || lower.contains("ధర") || lower.contains("விலை") || lower.contains("search")) {
            String reply = switch (language == null ? "en" : language) {
                case "te" -> "మీ సమీపంలోని పంట ధరలను వెతుకుతున్నాను.";
                case "ta" -> "உங்கள் அருகிலுள்ள பயிர் விலைகளைத் தேடுகிறேன்.";
                default -> "Searching current farm prices near your location.";
            };
            return new VoiceIntentResult("SEARCH_PRICES", "search_nearby_products", reply, null, null);
        }

        ParsedListingDraft draft = parseListingTranscript(transcript, language);
        String reply = switch (language == null ? "en" : language) {
            case "te" -> String.format("%s (%s %s @ ₹%s) డ్రాఫ్ట్ సిద్ధమైంది. దయచేసి నిర్ధారించండి.",
                    draft.cropNameTe(), draft.quantity(), draft.unit(), draft.retailPrice());
            case "ta" -> String.format("%s (%s %s @ ₹%s) வரைவு தயாராக உள்ளது. உறுதிப்படுத்தவும்.",
                    draft.cropNameTa(), draft.quantity(), draft.unit(), draft.retailPrice());
            default -> String.format("Draft ready: %s (%s %s at ₹%s/%s). Please confirm before publishing.",
                    draft.cropNameEn(), draft.quantity(), draft.unit(), draft.retailPrice(), draft.unit());
        };
        return new VoiceIntentResult("LIST_CROP", "create_draft_listing", reply, null, draft);
    }
}
