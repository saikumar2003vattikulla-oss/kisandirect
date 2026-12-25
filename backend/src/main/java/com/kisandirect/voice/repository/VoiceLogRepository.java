package com.kisandirect.voice.repository;

import com.kisandirect.voice.entity.VoiceLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface VoiceLogRepository extends JpaRepository<VoiceLog, UUID> {}
