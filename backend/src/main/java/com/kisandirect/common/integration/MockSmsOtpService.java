package com.kisandirect.common.integration;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Slf4j
@Service
public class MockSmsOtpService implements SmsOtpService {

    @Override
    public boolean sendOtp(String normalizedPhone, String otpCode, String language) {
        log.info("[MOCK-SMS] OTP for {} (lang={}): {} (replace with real SMS provider in prod)",
                normalizedPhone, language, otpCode);
        return true;
    }
}
