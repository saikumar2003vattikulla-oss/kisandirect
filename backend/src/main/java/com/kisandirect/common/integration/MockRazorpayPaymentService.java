package com.kisandirect.common.integration;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.UUID;

@Slf4j
@Service
public class MockRazorpayPaymentService implements PaymentService {

    @Override
    public PaymentOrder createOrder(String internalOrderNumber, BigDecimal amountInr) {
        String mockOrderId = "order_mock_" + UUID.randomUUID().toString().substring(0, 12);
        log.info("[MOCK-RAZORPAY] Created payment order {} for {} (INR {})",
                mockOrderId, internalOrderNumber, amountInr);
        return new PaymentOrder(mockOrderId, "INR", amountInr, "CREATED", "rzp_test_mock_key");
    }

    @Override
    public boolean verifySignature(String providerOrderId, String paymentId, String signature) {
        log.info("[MOCK-RAZORPAY] Verified mock signature for order={} payment={}", providerOrderId, paymentId);
        return true;
    }
}
