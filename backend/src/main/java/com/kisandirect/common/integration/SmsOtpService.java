package com.kisandirect.common.integration;

public interface SmsOtpService {
    /**
     * Dispatches an OTP via SMS (MSG91/Twilio/SNS in prod, logger mock in dev).
     */
    boolean sendOtp(String normalizedPhone, String otpCode, String language);
}
