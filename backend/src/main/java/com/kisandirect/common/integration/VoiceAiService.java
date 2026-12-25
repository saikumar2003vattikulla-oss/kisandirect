package com.kisandirect.common.integration;

import java.math.BigDecimal;

public interface VoiceAiService {
    record ParsedListingDraft(
            String cropNameEn,
            String cropNameTe,
            String cropNameTa,
            String category,
            BigDecimal quantity,
            BigDecimal retailPrice,
            String unit,
            String rawTranscript,
            double confidence
    ) {}

    record VoiceIntentResult(
            String intent,
            String toolName,
            String replyText,
            String ttsAudioUrl,
            ParsedListingDraft draftListing
    ) {}

    String speechToText(String audioBase64, String language);

    String textToSpeech(String text, String language);

    ParsedListingDraft parseListingTranscript(String transcript, String language);

    VoiceIntentResult processCommand(String transcript, String language);
}
