package com.kisandirect.auth.repository;

import com.kisandirect.auth.entity.FarmerProfile;
import com.kisandirect.auth.entity.VerificationStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface FarmerProfileRepository extends JpaRepository<FarmerProfile, UUID> {
    Optional<FarmerProfile> findByUserId(UUID userId);
    List<FarmerProfile> findByVerificationStatusOrderByCreatedAtDesc(VerificationStatus status);
    List<FarmerProfile> findAllByOrderByCreatedAtDesc();
}
