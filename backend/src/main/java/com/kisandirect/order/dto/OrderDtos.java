package com.kisandirect.order.dto;

import com.kisandirect.order.entity.FulfillmentType;
import com.kisandirect.order.entity.OrderStatus;
import com.kisandirect.order.entity.OrderTier;
import com.kisandirect.order.entity.PaymentStatus;
import com.kisandirect.product.entity.ProductUnit;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

public final class OrderDtos {
    private OrderDtos() {}

    public record PlaceOrderRequest(
            @NotNull(message = "Product ID is required")
            UUID productId,
            @NotNull(message = "Order tier is required")
            OrderTier orderTier,
            @NotNull(message = "Fulfillment type is required")
            FulfillmentType fulfillmentType,
            @NotNull @DecimalMin(value = "0.5", message = "Minimum quantity is 0.5")
            BigDecimal quantity,
            String deliveryAddress,
            Double deliveryLatitude,
            Double deliveryLongitude,
            String notes
    ) {}

    public record UpdateOrderStatusRequest(
            @NotNull(message = "Status is required")
            OrderStatus status
    ) {}

    public record OrderResponse(
            UUID id,
            String orderNumber,
            UUID productId,
            String cropNameEn,
            String cropNameTe,
            String cropNameTa,
            ProductUnit unit,
            UUID buyerId,
            String buyerName,
            String maskedBuyerPhone,
            UUID farmerId,
            String farmName,
            String farmerName,
            String maskedFarmerPhone,
            OrderTier orderTier,
            FulfillmentType fulfillmentType,
            BigDecimal quantity,
            BigDecimal unitPrice,
            BigDecimal totalAmount,
            PaymentStatus paymentStatus,
            String paymentReference,
            OrderStatus status,
            String deliveryAddress,
            String directionsToFarmUrl,
            String directionsToBuyerUrl,
            boolean hasReview,
            String notes,
            Instant createdAt
    ) {}
}
