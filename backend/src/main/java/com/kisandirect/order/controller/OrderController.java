package com.kisandirect.order.controller;

import com.kisandirect.auth.entity.UserRole;
import com.kisandirect.common.security.UserPrincipal;
import com.kisandirect.order.dto.OrderDtos.*;
import com.kisandirect.order.service.OrderService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/orders")
@RequiredArgsConstructor
@Tag(name = "Orders & Maps", description = "Transactional ordering with optimistic locking and Google Maps deep links")
public class OrderController {

    private final OrderService orderService;

    @PostMapping
    @PreAuthorize("hasAnyRole('END_USER', 'RETAILER')")
    @Operation(summary = "Place a retail or wholesale order (delivery or farm pickup)")
    public ResponseEntity<OrderResponse> placeOrder(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody PlaceOrderRequest req
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(orderService.placeOrder(principal.getId(), req));
    }

    @GetMapping("/mine")
    @Operation(summary = "List orders placed by the authenticated buyer")
    public ResponseEntity<List<OrderResponse>> myOrders(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(orderService.getBuyerOrders(principal.getId()));
    }

    @GetMapping("/incoming")
    @PreAuthorize("hasRole('FARMER')")
    @Operation(summary = "List incoming orders for the authenticated farmer")
    public ResponseEntity<List<OrderResponse>> incomingOrders(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(orderService.getFarmerIncomingOrders(principal.getId()));
    }

    @PatchMapping("/{orderId}/status")
    @Operation(summary = "Advance or cancel an order status")
    public ResponseEntity<OrderResponse> updateStatus(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID orderId,
            @Valid @RequestBody UpdateOrderStatusRequest req
    ) {
        return ResponseEntity.ok(orderService.updateStatus(
                principal.getId(), UserRole.valueOf(principal.getRole()), orderId, req.status()));
    }
}
