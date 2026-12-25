package com.kisandirect.order.service;

import com.kisandirect.auth.entity.FarmerProfile;
import com.kisandirect.auth.entity.User;
import com.kisandirect.auth.entity.UserRole;
import com.kisandirect.auth.repository.FarmerProfileRepository;
import com.kisandirect.auth.repository.UserRepository;
import com.kisandirect.common.exception.BadRequestException;
import com.kisandirect.common.exception.ConflictException;
import com.kisandirect.common.exception.ForbiddenException;
import com.kisandirect.common.exception.ResourceNotFoundException;
import com.kisandirect.common.integration.MapsService;
import com.kisandirect.common.integration.PaymentService;
import com.kisandirect.common.util.PhoneMasker;
import com.kisandirect.order.dto.OrderDtos.*;
import com.kisandirect.order.entity.*;
import com.kisandirect.order.repository.OrderRepository;
import com.kisandirect.product.entity.Product;
import com.kisandirect.product.entity.ProductStatus;
import com.kisandirect.product.repository.ProductRepository;
import com.kisandirect.review.repository.ReviewRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.Year;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class OrderService {

    private final OrderRepository orderRepository;
    private final ProductRepository productRepository;
    private final UserRepository userRepository;
    private final FarmerProfileRepository farmerProfileRepository;
    private final ReviewRepository reviewRepository;
    private final PaymentService paymentService;
    private final MapsService mapsService;

    private static final SecureRandom RANDOM = new SecureRandom();

    @Transactional
    @CacheEvict(value = "product_search", allEntries = true)
    public OrderResponse placeOrder(UUID buyerId, PlaceOrderRequest req) {
        User buyer = userRepository.findById(buyerId)
                .orElseThrow(() -> new ResourceNotFoundException("Buyer not found"));
        Product product = productRepository.findById(req.productId())
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));

        if (product.getStatus() != ProductStatus.ACTIVE) {
            throw new BadRequestException("This produce listing is currently not available for orders.");
        }
        if (product.getFarmer().getUser().getId().equals(buyerId)) {
            throw new BadRequestException("You cannot place an order on your own farm listing.");
        }

        BigDecimal unitPrice;
        if (req.orderTier() == OrderTier.WHOLESALE) {
            if (buyer.getRole() != UserRole.RETAILER) {
                throw new ForbiddenException("Wholesale bulk pricing is only available to registered Retailer accounts.");
            }
            if (product.getWholesalePrice() == null || product.getWholesaleMoq() == null) {
                throw new BadRequestException("This product does not offer wholesale bulk pricing.");
            }
            if (req.quantity().compareTo(product.getWholesaleMoq()) < 0) {
                throw new BadRequestException("Minimum order quantity for wholesale is "
                        + product.getWholesaleMoq() + " " + product.getUnit());
            }
            unitPrice = product.getWholesalePrice();
        } else {
            unitPrice = product.getRetailPrice();
        }

        // Optimistic-locked inventory decrement (Product has @Version)
        if (product.getAvailableQuantity().compareTo(req.quantity()) < 0) {
            throw new ConflictException("Only " + product.getAvailableQuantity() + " "
                    + product.getUnit() + " available in stock.");
        }
        BigDecimal remaining = product.getAvailableQuantity().subtract(req.quantity());
        product.setAvailableQuantity(remaining);
        if (remaining.compareTo(BigDecimal.ZERO) == 0) {
            product.setStatus(ProductStatus.OUT_OF_STOCK);
        }
        productRepository.saveAndFlush(product);

        BigDecimal totalAmount = unitPrice.multiply(req.quantity()).setScale(2, RoundingMode.HALF_UP);
        String orderNumber = "KD-" + Year.now().getValue() + "-" + (10000 + RANDOM.nextInt(90000));
        PaymentService.PaymentOrder paymentOrder = paymentService.createOrder(orderNumber, totalAmount);

        Double delLat = req.deliveryLatitude() != null ? req.deliveryLatitude() : buyer.getLatitude();
        Double delLng = req.deliveryLongitude() != null ? req.deliveryLongitude() : buyer.getLongitude();
        String delAddr = req.deliveryAddress() != null && !req.deliveryAddress().isBlank()
                ? req.deliveryAddress().trim()
                : (req.fulfillmentType() == FulfillmentType.FARM_PICKUP
                    ? "Farm Pickup — " + product.getVillage() + ", " + product.getDistrict()
                    : buyer.getAddress());

        Order order = Order.builder()
                .orderNumber(orderNumber)
                .product(product)
                .buyer(buyer)
                .farmer(product.getFarmer())
                .orderTier(req.orderTier())
                .fulfillmentType(req.fulfillmentType())
                .quantity(req.quantity())
                .unitPrice(unitPrice)
                .totalAmount(totalAmount)
                .paymentStatus(PaymentStatus.PENDING)
                .paymentReference(paymentOrder.providerOrderId())
                .status(OrderStatus.PENDING)
                .deliveryAddress(delAddr)
                .deliveryLatitude(delLat)
                .deliveryLongitude(delLng)
                .notes(req.notes())
                .build();

        return toDto(orderRepository.save(order));
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getBuyerOrders(UUID buyerId) {
        return orderRepository.findByBuyerIdOrderByCreatedAtDesc(buyerId)
                .stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<OrderResponse> getFarmerIncomingOrders(UUID farmerUserId) {
        FarmerProfile fp = farmerProfileRepository.findByUserId(farmerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Farmer profile not found"));
        return orderRepository.findByFarmerIdOrderByCreatedAtDesc(fp.getId())
                .stream().map(this::toDto).toList();
    }

    @Transactional
    @CacheEvict(value = "product_search", allEntries = true)
    public OrderResponse updateStatus(UUID actorId, UserRole actorRole, UUID orderId, OrderStatus nextStatus) {
        Order order = orderRepository.findById(orderId)
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));

        boolean isFarmerOwner = order.getFarmer().getUser().getId().equals(actorId);
        boolean isBuyerOwner = order.getBuyer().getId().equals(actorId);
        boolean isAdmin = actorRole == UserRole.ADMIN;

        if (!isFarmerOwner && !isBuyerOwner && !isAdmin) {
            throw new ForbiddenException("Not authorized to update this order");
        }

        if (isBuyerOwner && !isAdmin && nextStatus != OrderStatus.CANCELLED && nextStatus != OrderStatus.COMPLETED) {
            throw new ForbiddenException("Buyers can only cancel pending orders or confirm completion.");
        }
        if (order.getStatus() == OrderStatus.COMPLETED || order.getStatus() == OrderStatus.CANCELLED) {
            throw new BadRequestException("Cannot change status of a " + order.getStatus() + " order.");
        }

        // Restore stock when cancelled
        if (nextStatus == OrderStatus.CANCELLED) {
            Product product = order.getProduct();
            product.setAvailableQuantity(product.getAvailableQuantity().add(order.getQuantity()));
            if (product.getStatus() == ProductStatus.OUT_OF_STOCK) {
                product.setStatus(ProductStatus.ACTIVE);
            }
            productRepository.save(product);
        }

        if (nextStatus == OrderStatus.COMPLETED) {
            order.setPaymentStatus(PaymentStatus.PAID);
        }

        order.setStatus(nextStatus);
        return toDto(orderRepository.save(order));
    }

    public OrderResponse toDto(Order o) {
        User farmerUser = o.getFarmer().getUser();
        boolean reviewed = reviewRepository.existsByOrderId(o.getId());
        return new OrderResponse(
                o.getId(),
                o.getOrderNumber(),
                o.getProduct().getId(),
                o.getProduct().getCropNameEn(),
                o.getProduct().getCropNameTe(),
                o.getProduct().getCropNameTa(),
                o.getProduct().getUnit(),
                o.getBuyer().getId(),
                o.getBuyer().getFullName(),
                PhoneMasker.mask(o.getBuyer().getPhone()),
                o.getFarmer().getId(),
                o.getFarmer().getFarmName(),
                farmerUser.getFullName(),
                PhoneMasker.mask(farmerUser.getPhone()),
                o.getOrderTier(),
                o.getFulfillmentType(),
                o.getQuantity(),
                o.getUnitPrice(),
                o.getTotalAmount(),
                o.getPaymentStatus(),
                o.getPaymentReference(),
                o.getStatus(),
                o.getDeliveryAddress(),
                mapsService.buildDirectionsUrl(farmerUser.getLatitude(), farmerUser.getLongitude()),
                mapsService.buildDirectionsUrl(o.getDeliveryLatitude(), o.getDeliveryLongitude()),
                reviewed,
                o.getNotes(),
                o.getCreatedAt()
        );
    }
}
