package com.kisandirect.auth.controller;

import com.kisandirect.auth.dto.AuthDtos.*;
import com.kisandirect.auth.service.AuthService;
import com.kisandirect.common.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@RequiredArgsConstructor
@Tag(name = "Auth & Profile", description = "Mobile OTP login, JWT refresh, and profile management")
public class AuthController {

    private final AuthService authService;

    @PostMapping("/otp/send")
    @Operation(summary = "Send OTP to mobile number (mock returns 123456 in dev)")
    public ResponseEntity<SendOtpResponse> sendOtp(@Valid @RequestBody SendOtpRequest req) {
        return ResponseEntity.ok(authService.sendOtp(req));
    }

    @PostMapping("/otp/verify")
    @Operation(summary = "Verify OTP and issue JWT access + refresh tokens")
    public ResponseEntity<AuthResponse> verifyOtp(@Valid @RequestBody VerifyOtpRequest req) {
        return ResponseEntity.ok(authService.verifyOtp(req));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Rotate refresh token and issue new JWT pair")
    public ResponseEntity<AuthResponse> refresh(@Valid @RequestBody RefreshTokenRequest req) {
        return ResponseEntity.ok(authService.refresh(req));
    }

    @PostMapping("/logout")
    @Operation(summary = "Revoke refresh token on logout")
    public ResponseEntity<Void> logout(@RequestBody(required = false) RefreshTokenRequest req) {
        if (req != null) {
            authService.logout(req.refreshToken());
        }
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    @Operation(summary = "Get authenticated user profile")
    public ResponseEntity<UserProfileDto> me(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(authService.getMe(principal.getId()));
    }

    @PutMapping("/me")
    @Operation(summary = "Update user profile, coordinates, language, and farmer details")
    public ResponseEntity<UserProfileDto> updateMe(@AuthenticationPrincipal UserPrincipal principal,
                                                   @Valid @RequestBody UpdateProfileRequest req) {
        return ResponseEntity.ok(authService.updateProfile(principal.getId(), req));
    }
}
