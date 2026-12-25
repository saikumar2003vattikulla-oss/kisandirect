package com.kisandirect.auth.service;

import com.kisandirect.auth.dto.AuthDtos.*;
import com.kisandirect.auth.entity.*;
import com.kisandirect.auth.repository.FarmerProfileRepository;
import com.kisandirect.auth.repository.OtpVerificationRepository;
import com.kisandirect.auth.repository.RefreshTokenRepository;
import com.kisandirect.auth.repository.UserRepository;
import com.kisandirect.common.config.AppProperties;
import com.kisandirect.common.exception.BadRequestException;
import com.kisandirect.common.exception.ResourceNotFoundException;
import com.kisandirect.common.integration.MapsService;
import com.kisandirect.common.integration.SmsOtpService;
import com.kisandirect.common.security.JwtTokenProvider;
import com.kisandirect.common.util.GeoUtils;
import com.kisandirect.common.util.PhoneMasker;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.HexFormat;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final OtpVerificationRepository otpRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final FarmerProfileRepository farmerProfileRepository;
    private final SmsOtpService smsOtpService;
    private final JwtTokenProvider jwtTokenProvider;
    private final MapsService mapsService;
    private final AppProperties props;

    private static final SecureRandom RANDOM = new SecureRandom();

    @Transactional
    public SendOtpResponse sendOtp(SendOtpRequest req) {
        String normalizedPhone = PhoneMasker.normalizeIndianPhone(req.phone());
        boolean exists = userRepository.findByPhone(normalizedPhone).isPresent();

        if ("SIGNUP".equals(req.mode()) && exists) {
            throw new com.kisandirect.common.exception.ApiException(
                    org.springframework.http.HttpStatus.CONFLICT,
                    "PHONE_EXISTS",
                    "This phone number is already registered. Please switch to Sign In."
            );
        }
        if ("SIGNIN".equals(req.mode()) && !exists) {
            throw new com.kisandirect.common.exception.ApiException(
                    org.springframework.http.HttpStatus.NOT_FOUND,
                    "PHONE_NOT_FOUND",
                    "No account found with this phone number. Please switch to Sign Up."
            );
        }

        // Enforce 30-second resend cooldown
        var latestOpt = otpRepository.findTopByPhoneAndVerifiedFalseOrderByCreatedAtDesc(normalizedPhone);
        if (latestOpt.isPresent()) {
            Instant nextAllowed = latestOpt.get().getCreatedAt().plusSeconds(30);
            if (Instant.now().isBefore(nextAllowed)) {
                long waitSec = Math.max(1, Duration.between(Instant.now(), nextAllowed).getSeconds());
                throw new com.kisandirect.common.exception.ApiException(
                        org.springframework.http.HttpStatus.TOO_MANY_REQUESTS,
                        "OTP_COOLDOWN",
                        "Please wait " + waitSec + "s before requesting another OTP."
                );
            }
        }

        String lang = req.preferredLanguage() != null ? req.preferredLanguage() : "en";
        String otpCode = props.getOtp().isMockEnabled()
                ? props.getOtp().getMockCode()
                : String.format("%06d", RANDOM.nextInt(1_000_000));

        OtpVerification record = OtpVerification.builder()
                .phone(normalizedPhone)
                .otpHash(sha256(otpCode))
                .expiresAt(Instant.now().plus(props.getOtp().getExpiryMinutes(), ChronoUnit.MINUTES))
                .attempts(0)
                .verified(false)
                .build();
        otpRepository.save(record);

        smsOtpService.sendOtp(normalizedPhone, otpCode, lang);

        return new SendOtpResponse(
                "OTP sent successfully",
                PhoneMasker.mask(normalizedPhone),
                props.getOtp().getExpiryMinutes() * 60,
                30,
                exists,
                props.getOtp().isMockEnabled() ? otpCode : null
        );
    }

    @Transactional
    public AuthResponse verifyOtp(VerifyOtpRequest req) {
        String normalizedPhone = PhoneMasker.normalizeIndianPhone(req.phone());
        OtpVerification otpRecord = otpRepository.findTopByPhoneAndVerifiedFalseOrderByCreatedAtDesc(normalizedPhone)
                .orElseThrow(() -> new BadRequestException("No active OTP found. Please request a new OTP."));

        if (otpRecord.getExpiresAt().isBefore(Instant.now())) {
            throw new BadRequestException("OTP has expired. Please request a new OTP.");
        }
        int maxAttempts = props.getOtp().getMaxAttempts();
        if (otpRecord.getAttempts() >= maxAttempts) {
            throw new BadRequestException("Maximum OTP attempts exceeded. Please request a new OTP.");
        }

        otpRecord.setAttempts(otpRecord.getAttempts() + 1);
        if (!otpRecord.getOtpHash().equals(sha256(req.otp()))) {
            otpRepository.save(otpRecord);
            int remaining = Math.max(0, maxAttempts - otpRecord.getAttempts());
            if (remaining == 0) {
                throw new BadRequestException("Invalid OTP. Maximum attempts reached — please request a new OTP.");
            }
            throw new BadRequestException("Invalid OTP code. " + remaining + " attempt(s) remaining.");
        }

        User user = userRepository.findByPhone(normalizedPhone).orElse(null);
        if ("SIGNUP".equals(req.mode()) && user != null) {
            throw new com.kisandirect.common.exception.ApiException(
                    org.springframework.http.HttpStatus.CONFLICT,
                    "PHONE_EXISTS",
                    "This phone number is already registered. Please switch to Sign In."
            );
        }
        if ("SIGNIN".equals(req.mode()) && user == null) {
            throw new com.kisandirect.common.exception.ApiException(
                    org.springframework.http.HttpStatus.NOT_FOUND,
                    "PHONE_NOT_FOUND",
                    "No account found with this phone number. Please switch to Sign Up."
            );
        }

        otpRecord.setVerified(true);
        otpRepository.save(otpRecord);

        boolean isNewUser = false;
        String adminPhoneCfg = props.getBootstrapAdminPhone();
        boolean isBootstrapAdmin = adminPhoneCfg != null
                && !adminPhoneCfg.isBlank()
                && normalizedPhone.equals(PhoneMasker.normalizeIndianPhone(adminPhoneCfg));

        if (user == null) {
            if (req.fullName() == null || req.fullName().isBlank()) {
                throw new BadRequestException("Full name is required to create an account.");
            }
            isNewUser = true;
            UserRole assignedRole = isBootstrapAdmin
                    ? UserRole.ADMIN
                    : ((req.role() == null || req.role() == UserRole.ADMIN) ? UserRole.END_USER : req.role());
            user = User.builder()
                    .phone(normalizedPhone)
                    .fullName(req.fullName().trim())
                    .role(assignedRole)
                    .preferredLanguage(req.preferredLanguage() != null ? req.preferredLanguage() : "en")
                    .active(true)
                    .build();
            user = userRepository.save(user);

            if (assignedRole == UserRole.FARMER) {
                FarmerProfile fp = FarmerProfile.builder()
                        .user(user)
                        .farmName(user.getFullName().isBlank() ? "My Farm" : user.getFullName() + "'s Farm")
                        .village("Pending")
                        .district("Pending")
                        .state("Telangana")
                        .verificationStatus(VerificationStatus.PENDING)
                        .build();
                farmerProfileRepository.save(fp);
            }
        } else if (isBootstrapAdmin && user.getRole() != UserRole.ADMIN) {
            user.setRole(UserRole.ADMIN);
            user = userRepository.save(user);
        }

        return issueTokens(user, isNewUser);
    }

    @Transactional
    public void logout(String refreshToken) {
        if (refreshToken == null || refreshToken.isBlank()) return;
        refreshTokenRepository.findByTokenHashAndRevokedFalse(sha256(refreshToken)).ifPresent(rt -> {
            rt.setRevoked(true);
            refreshTokenRepository.save(rt);
        });
    }

    @Transactional
    public AuthResponse refresh(RefreshTokenRequest req) {
        String hash = sha256(req.refreshToken());
        RefreshToken existing = refreshTokenRepository.findByTokenHashAndRevokedFalse(hash)
                .orElseThrow(() -> new BadRequestException("Invalid or revoked refresh token."));
        if (existing.getExpiresAt().isBefore(Instant.now())) {
            existing.setRevoked(true);
            refreshTokenRepository.save(existing);
            throw new BadRequestException("Refresh token has expired. Please login again.");
        }
        existing.setRevoked(true);
        refreshTokenRepository.save(existing);
        return issueTokens(existing.getUser(), false);
    }

    @Transactional(readOnly = true)
    public UserProfileDto getMe(UUID userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        return toUserProfileDto(user);
    }

    @Transactional
    public UserProfileDto updateProfile(UUID userId, UpdateProfileRequest req) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (req.fullName() != null && !req.fullName().isBlank()) {
            user.setFullName(req.fullName().trim());
        }
        if (req.preferredLanguage() != null) {
            user.setPreferredLanguage(req.preferredLanguage());
        }
        if (req.address() != null) {
            user.setAddress(req.address().trim());
        }
        if (Boolean.TRUE.equals(req.clearCoordinates())) {
            user.setLatitude(null);
            user.setLongitude(null);
            user.setLocation(null);
        } else if (req.latitude() != null && req.longitude() != null) {
            user.setLatitude(req.latitude());
            user.setLongitude(req.longitude());
            user.setLocation(GeoUtils.toPoint(req.latitude(), req.longitude()));
        }
        user = userRepository.save(user);

        if (user.getRole() == UserRole.FARMER) {
            User finalUser = user;
            FarmerProfile fp = farmerProfileRepository.findByUserId(userId)
                    .orElseGet(() -> FarmerProfile.builder()
                            .user(finalUser)
                            .farmName("My Farm")
                            .village("Pending")
                            .district("Pending")
                            .state("Telangana")
                            .build());
            if (req.farmName() != null && !req.farmName().isBlank()) fp.setFarmName(req.farmName().trim());
            if (req.village() != null && !req.village().isBlank()) fp.setVillage(req.village().trim());
            if (req.district() != null && !req.district().isBlank()) fp.setDistrict(req.district().trim());
            if (req.state() != null && !req.state().isBlank()) fp.setState(req.state().trim());
            farmerProfileRepository.save(fp);
        }

        return toUserProfileDto(user);
    }

    @Transactional(readOnly = true)
    public PublicFarmerDto getPublicFarmer(UUID farmerId) {
        FarmerProfile fp = farmerProfileRepository.findById(farmerId)
                .orElseThrow(() -> new ResourceNotFoundException("Farmer not found"));
        User u = fp.getUser();
        return new PublicFarmerDto(
                fp.getId(),
                u.getFullName(),
                PhoneMasker.mask(u.getPhone()),
                fp.getFarmName(),
                fp.getVillage(),
                fp.getDistrict(),
                fp.getState(),
                fp.getVerificationStatus(),
                fp.getAverageRating(),
                fp.getReviewCount(),
                u.getLatitude(),
                u.getLongitude(),
                mapsService.buildDirectionsUrl(u.getLatitude(), u.getLongitude())
        );
    }

    public UserProfileDto toUserProfileDto(User user) {
        FarmerProfileDto fpDto = null;
        if (user.getRole() == UserRole.FARMER) {
            fpDto = farmerProfileRepository.findByUserId(user.getId())
                    .map(fp -> new FarmerProfileDto(
                            fp.getId(),
                            fp.getFarmName(),
                            fp.getVillage(),
                            fp.getDistrict(),
                            fp.getState(),
                            fp.getVerificationStatus(),
                            fp.getAverageRating(),
                            fp.getReviewCount()
                    ))
                    .orElse(null);
        }
        return new UserProfileDto(
                user.getId(),
                PhoneMasker.mask(user.getPhone()),
                user.getFullName(),
                user.getRole(),
                user.getPreferredLanguage(),
                user.getLatitude(),
                user.getLongitude(),
                user.getAddress(),
                fpDto
        );
    }

    private AuthResponse issueTokens(User user, boolean isNewUser) {
        String accessToken = jwtTokenProvider.generateAccessToken(user.getId(), user.getPhone(), user.getRole().name());
        String refreshToken = jwtTokenProvider.generateRefreshToken(user.getId());

        RefreshToken entity = RefreshToken.builder()
                .user(user)
                .tokenHash(sha256(refreshToken))
                .expiresAt(Instant.now().plusMillis(jwtTokenProvider.getRefreshExpMs()))
                .revoked(false)
                .build();
        refreshTokenRepository.save(entity);

        return new AuthResponse(
                accessToken,
                refreshToken,
                jwtTokenProvider.getAccessExpMs() / 1000,
                isNewUser,
                toUserProfileDto(user)
        );
    }

    private static String sha256(String value) {
        try {
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(md.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (Exception e) {
            throw new IllegalStateException("SHA-256 unavailable", e);
        }
    }
}
