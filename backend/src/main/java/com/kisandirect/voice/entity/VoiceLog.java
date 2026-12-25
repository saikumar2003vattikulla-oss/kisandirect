package com.kisandirect.voice.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "voice_logs")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class VoiceLog {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "user_id")
    private UUID userId;

    @Column(nullable = false, length = 5)
    private String language;

    @Column(name = "input_type", nullable = false, length = 15)
    private String inputType;

    @Column(nullable = false)
    private String transcript;

    @Column(length = 50)
    private String intent;

    @Column(name = "tool_called", length = 80)
    private String toolCalled;

    @Column(name = "response_text")
    private String responseText;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    protected void onCreate() {
        this.createdAt = Instant.now();
    }
}
