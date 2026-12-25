package com.kisandirect.voice.controller;

import com.kisandirect.common.integration.VoiceAiService;
import com.kisandirect.common.security.UserPrincipal;
import com.kisandirect.voice.entity.VoiceLog;
import com.kisandirect.voice.repository.VoiceLogRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.constraints.Pattern;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/voice")
@RequiredArgsConstructor
@Tag(name = "AI Voice Agent (Sarvam Stub)", description = "Multilingual voice command contract (en/te/ta) with tool-calling stub")
public class VoiceController {

    private final VoiceAiService voiceAiService;
    private final VoiceLogRepository voiceLogRepository;

    public record VoiceCommandRequest(
            String text,
            String audioBase64,
            @Pattern(regexp = "^(en|te|ta)$")
            String language
    ) {}

    public record VoiceCommandResponse(
            String language,
            String transcript,
            String intent,
            String toolCalled,
            String replyText,
            String ttsAudioUrl,
            VoiceAiService.ParsedListingDraft draftListing,
            String provider
    ) {}

    @PostMapping("/command")
    @Operation(summary = "Send Telugu/Tamil/English text or audio to AI voice agent (stub)")
    public ResponseEntity<VoiceCommandResponse> command(
            @AuthenticationPrincipal UserPrincipal principal,
            @RequestBody VoiceCommandRequest req
    ) {
        String lang = req.language() != null ? req.language() : "en";
        String inputType = (req.audioBase64() != null && !req.audioBase64().isBlank()) ? "AUDIO" : "TEXT";
        String transcript = (req.text() != null && !req.text().isBlank())
                ? req.text().trim()
                : voiceAiService.speechToText(req.audioBase64(), lang);

        VoiceAiService.VoiceIntentResult result = voiceAiService.processCommand(transcript, lang);
        String ttsUrl = voiceAiService.textToSpeech(result.replyText(), lang);

        voiceLogRepository.save(VoiceLog.builder()
                .userId(principal != null ? principal.getId() : null)
                .language(lang)
                .inputType(inputType)
                .transcript(transcript)
                .intent(result.intent())
                .toolCalled(result.toolName())
                .responseText(result.replyText())
                .build());

        return ResponseEntity.ok(new VoiceCommandResponse(
                lang,
                transcript,
                result.intent(),
                result.toolName(),
                result.replyText(),
                ttsUrl,
                result.draftListing(),
                "mock-sarvam-v1"
        ));
    }

    @GetMapping("/capabilities")
    @Operation(summary = "Describe supported voice languages and tool contracts")
    public ResponseEntity<Map<String, Object>> capabilities() {
        return ResponseEntity.ok(Map.of(
                "provider", "mock-sarvam-v1",
                "languages", new String[]{"en", "te", "ta"},
                "tools", new String[]{"create_draft_listing", "get_user_orders", "search_nearby_products"},
                "status", "STUB_READY_FOR_SARVAM_API_KEY"
        ));
    }
}
