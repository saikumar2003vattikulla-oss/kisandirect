package com.kisandirect.review.controller;

import com.kisandirect.common.security.UserPrincipal;
import com.kisandirect.review.service.ReviewService;
import com.kisandirect.review.service.ReviewService.CreateReviewRequest;
import com.kisandirect.review.service.ReviewService.ReviewResponse;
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
@RequestMapping("/api/v1/reviews")
@RequiredArgsConstructor
@Tag(name = "Ratings & Reviews", description = "Verified buyer reviews for COMPLETED orders")
public class ReviewController {

    private final ReviewService reviewService;

    @PostMapping
    @PreAuthorize("hasAnyRole('END_USER', 'RETAILER')")
    @Operation(summary = "Submit a verified 1-5 star review for a COMPLETED order")
    public ResponseEntity<ReviewResponse> submit(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateReviewRequest req
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(reviewService.submitReview(principal.getId(), req));
    }

    @GetMapping("/farmer/{farmerId}")
    @Operation(summary = "List visible verified reviews for a farmer")
    public ResponseEntity<List<ReviewResponse>> byFarmer(@PathVariable UUID farmerId) {
        return ResponseEntity.ok(reviewService.getFarmerReviews(farmerId));
    }

    @GetMapping("/product/{productId}")
    @Operation(summary = "List visible verified reviews for a product")
    public ResponseEntity<List<ReviewResponse>> byProduct(@PathVariable UUID productId) {
        return ResponseEntity.ok(reviewService.getProductReviews(productId));
    }
}
