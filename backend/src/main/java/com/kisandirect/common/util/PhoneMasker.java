package com.kisandirect.common.util;

import java.util.regex.Pattern;

public final class PhoneMasker {
    private static final Pattern INDIAN_MOBILE = Pattern.compile("^[6-9]\\d{9}$");
    private static final Pattern E164_PHONE = Pattern.compile("^\\+[1-9]\\d{7,14}$");

    private PhoneMasker() {}

    /**
     * Masks raw phone numbers for DPDP Act compliance in public/cross-user responses.
     * Example: "+919848011111" -> "+91 ******1111"
     */
    public static String mask(String phone) {
        if (phone == null || phone.isBlank()) {
            return "";
        }
        String clean = phone.trim();
        if (clean.length() <= 4) {
            return "****";
        }
        String last4 = clean.substring(clean.length() - 4);
        if (clean.startsWith("+91") && clean.length() >= 13) {
            return "+91 ******" + last4;
        }
        return "******" + last4;
    }

    /**
     * Strictly normalizes and validates phone numbers:
     * - Indian numbers (+91 or 10 local digits): must be 10 digits starting with 6-9.
     * - International numbers (+...): must match E.164 (+[1-9] followed by 7-14 digits).
     */
    public static String normalizeIndianPhone(String raw) {
        if (raw == null || raw.isBlank()) {
            throw new IllegalArgumentException("Phone number is required.");
        }
        // Strip accidental spaces, dashes, and parentheses
        String cleaned = raw.trim().replaceAll("[\\s\\-()]", "");
        if (cleaned.isEmpty()) {
            throw new IllegalArgumentException("Phone number is required.");
        }

        if (cleaned.startsWith("+91")) {
            String local = cleaned.substring(3);
            if (!INDIAN_MOBILE.matcher(local).matches()) {
                throw new IllegalArgumentException(
                        "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.");
            }
            return "+91" + local;
        }

        if (cleaned.startsWith("+")) {
            if (!E164_PHONE.matcher(cleaned).matches()) {
                throw new IllegalArgumentException(
                        "Enter a valid international phone number in E.164 format (e.g., +14155552671).");
            }
            return cleaned;
        }

        String digits = cleaned.replaceAll("[^0-9]", "");
        if (digits.length() == 10 && INDIAN_MOBILE.matcher(digits).matches()) {
            return "+91" + digits;
        }
        if (digits.length() == 12 && digits.startsWith("91") && INDIAN_MOBILE.matcher(digits.substring(2)).matches()) {
            return "+" + digits;
        }
        throw new IllegalArgumentException(
                "Enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.");
    }
}
