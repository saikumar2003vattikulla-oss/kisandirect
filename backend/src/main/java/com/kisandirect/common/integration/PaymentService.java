package com.kisandirect.common.integration;

import java.math.BigDecimal;

public interface PaymentService {
    record PaymentOrder(String providerOrderId, String currency, BigDecimal amount, String status, String keyId) {}

    /**
     * Creates a UPI/advance payment intent (Razorpay in prod, mock in dev).
     */
    PaymentOrder createOrder(String internalOrderNumber, BigDecimal amountInr);

    boolean verifySignature(String providerOrderId, String paymentId, String signature);
}
