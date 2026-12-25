package com.kisandirect.auth.dto;

import com.kisandirect.auth.entity.UserRole;
import com.kisandirect.auth.entity.VerificationStatus;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

import java.math.BigDecimal;
import java.util.UUID;

public final class AuthDtos {
    private AuthDtos() {}

    public record SendOtpRequest(
            @NotBlank(message = "Phone number is required")
            String phone,
            @Pattern(regexp = "^(en|te|ta)$", message = "Language must be en, te, or ta")
            String preferredLanguage,
            @Pattern(regexp = "^(SIGNUP|SIGNIN)$", message = "Mode must be SIGNUP or SIGNIN")
            String mode
    ) {}

    public record SendOtpResponse(
            String message,
            String maskedPhone,
            int expiresInSeconds,
            int resendCooldownSeconds,
            boolean userExists,
            String devOtpHint
    ) {}

    public record VerifyOtpRequest(
            @NotBlank(message = "Phone number is required")
            String phone,
            @NotBlank(message = "OTP is required")
            @Pattern(regexp = "^\\d{6}$", message = "OTP must be 6 digits")
            String otp,
            UserRole role,
            String fullName,
            @Pattern(regexp = "^(en|te|ta)$", message = "Language must be en, te, or ta")
            String preferredLanguage,
            @Pattern(regexp = "^(SIGNUP|SIGNIN)$", message = "Mode must be SIGNUP or SIGNIN")
            String mode
    ) {}

    public record RefreshTokenRequest(
            @NotBlank(message = "Refresh token is required")
            String refreshToken
    ) {}

    public record FarmerProfileDto(
            UUID id,
            String farmName,
            String village,
            String district,
            String state,
            VerificationStatus verificationStatus,
            BigDecimal averageRating,
            int reviewCount
    ) {}

    public record PublicFarmerDto(
            UUID id,
            String farmerName,
            String maskedPhone,
            String farmName,
            String village,
            String district,
            String state,
            VerificationStatus verificationStatus,
            BigDecimal averageRating,
            int reviewCount,
            Double latitude,
            Double longitude,
            String directionsUrl
    ) {}

    public record UserProfileDto(
            UUID id,
            String maskedPhone,
            String fullName,
            UserRole role,
            String preferredLanguage,
            Double latitude,
            Double longitude,
            String address,
            FarmerProfileDto farmerProfile
    ) {}

    public record AuthResponse(
            String accessToken,
            String refreshToken,
            long expiresInSeconds,
            boolean isNewUser,
            UserProfileDto user
    ) {}

    public record UpdateProfileRequest(
            String fullName,
            @Pattern(regexp = "^(en|te|ta)$", message = "Language must be en, te, or ta")
            String preferredLanguage,
            @DecimalMin("-90.0") @DecimalMax("90.0")
            Double latitude,
            @DecimalMin("-180.0") @DecimalMax("180.0")
            Double longitude,
            Boolean clearCoordinates,
            String address,
            // Optional farmer profile fields
            String farmName,
            String village,
            String district,
            String state
    ) {}
}
