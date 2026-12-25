package com.kisandirect.admin.controller;

import com.kisandirect.admin.entity.Complaint;
import com.kisandirect.admin.repository.ComplaintRepository;
import com.kisandirect.auth.entity.FarmerProfile;
import com.kisandirect.auth.entity.VerificationStatus;
import com.kisandirect.auth.repository.FarmerProfileRepository;
import com.kisandirect.common.exception.ResourceNotFoundException;
import com.kisandirect.common.security.UserPrincipal;
import com.kisandirect.common.util.PhoneMasker;
import com.kisandirect.product.entity.Product;
import com.kisandirect.product.entity.ProductStatus;
import com.kisandirect.product.repository.ProductRepository;
import com.kisandirect.review.entity.Review;
import com.kisandirect.review.repository.ReviewRepository;
import com.kisandirect.review.service.ReviewService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
@PreAuthorize("hasRole('ADMIN')")
@Tag(name = "Admin Moderation", description = "Verify farmers, moderate listings/reviews, resolve complaints")
public class AdminController {

    private final FarmerProfileRepository farmerProfileRepository;
    private final ProductRepository productRepository;
    private final ReviewRepository reviewRepository;
    private final ReviewService reviewService;
    private final ComplaintRepository complaintRepository;

    public record FarmerAdminDto(UUID id, String farmerName, String maskedPhone, String farmName,
                                 String village, String district, VerificationStatus status,
                                 BigDecimal averageRating, int reviewCount) {}

    public record VerifyFarmerRequest(@NotNull VerificationStatus status) {}
    public record ModerateProductRequest(@NotNull ProductStatus status) {}
    public record ModerateReviewRequest(boolean visible) {}
    public record ResolveComplaintRequest(@NotNull Complaint.Status status, String resolutionNote) {}
    public record CreateComplaintRequest(UUID orderId, UUID productId, @NotBlank String subject, @NotBlank String description) {}
    public record ComplaintDto(UUID id, String reporterName, UUID orderId, UUID productId,
                               String subject, String description, Complaint.Status status,
                               String resolutionNote, Instant createdAt) {}

    @GetMapping("/farmers")
    @Operation(summary = "List all farmers for verification")
    public ResponseEntity<List<FarmerAdminDto>> listFarmers() {
        List<FarmerAdminDto> list = farmerProfileRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(fp -> new FarmerAdminDto(
                        fp.getId(),
                        fp.getUser().getFullName(),
                        PhoneMasker.mask(fp.getUser().getPhone()),
                        fp.getFarmName(),
                        fp.getVillage(),
                        fp.getDistrict(),
                        fp.getVerificationStatus(),
                        fp.getAverageRating(),
                        fp.getReviewCount()
                )).toList();
        return ResponseEntity.ok(list);
    }

    @PatchMapping("/farmers/{farmerId}/verification")
    @Transactional
    @CacheEvict(value = "product_search", allEntries = true)
    @Operation(summary = "Approve or reject a farmer profile")
    public ResponseEntity<FarmerAdminDto> verifyFarmer(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID farmerId,
            @Valid @RequestBody VerifyFarmerRequest req
    ) {
        FarmerProfile fp = farmerProfileRepository.findById(farmerId)
                .orElseThrow(() -> new ResourceNotFoundException("Farmer profile not found"));
        fp.setVerificationStatus(req.status());
        fp.setVerifiedAt(Instant.now());
        fp.setVerifiedBy(principal.getId());
        fp = farmerProfileRepository.save(fp);
        return ResponseEntity.ok(new FarmerAdminDto(
                fp.getId(), fp.getUser().getFullName(), PhoneMasker.mask(fp.getUser().getPhone()),
                fp.getFarmName(), fp.getVillage(), fp.getDistrict(), fp.getVerificationStatus(),
                fp.getAverageRating(), fp.getReviewCount()
        ));
    }

    @PatchMapping("/products/{productId}/status")
    @Transactional
    @CacheEvict(value = "product_search", allEntries = true)
    @Operation(summary = "Moderate a listing (ACTIVE / MODERATION_HOLD / ARCHIVED)")
    public ResponseEntity<String> moderateProduct(
            @PathVariable UUID productId,
            @Valid @RequestBody ModerateProductRequest req
    ) {
        Product p = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));
        p.setStatus(req.status());
        productRepository.save(p);
        return ResponseEntity.ok("Product status updated to " + req.status());
    }

    @PatchMapping("/reviews/{reviewId}/visibility")
    @Transactional
    @CacheEvict(value = "product_search", allEntries = true)
    @Operation(summary = "Hide or restore a flagged review and recompute farmer rating")
    public ResponseEntity<String> moderateReview(
            @PathVariable UUID reviewId,
            @Valid @RequestBody ModerateReviewRequest req
    ) {
        Review r = reviewRepository.findById(reviewId)
                .orElseThrow(() -> new ResourceNotFoundException("Review not found"));
        r.setVisible(req.visible());
        reviewRepository.save(r);
        reviewService.recalculateFarmerRating(r.getFarmer().getId());
        return ResponseEntity.ok("Review visibility updated to " + req.visible());
    }

    @GetMapping("/complaints")
    @Operation(summary = "List all user complaints")
    public ResponseEntity<List<ComplaintDto>> listComplaints() {
        List<ComplaintDto> list = complaintRepository.findAllByOrderByCreatedAtDesc().stream()
                .map(c -> new ComplaintDto(c.getId(), c.getReporter().getFullName(), c.getOrderId(),
                        c.getProductId(), c.getSubject(), c.getDescription(), c.getStatus(),
                        c.getResolutionNote(), c.getCreatedAt()))
                .toList();
        return ResponseEntity.ok(list);
    }

    @PatchMapping("/complaints/{complaintId}")
    @Transactional
    @Operation(summary = "Resolve or dismiss a complaint")
    public ResponseEntity<ComplaintDto> resolveComplaint(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID complaintId,
            @Valid @RequestBody ResolveComplaintRequest req
    ) {
        Complaint c = complaintRepository.findById(complaintId)
                .orElseThrow(() -> new ResourceNotFoundException("Complaint not found"));
        c.setStatus(req.status());
        c.setResolutionNote(req.resolutionNote());
        c.setResolvedBy(principal.getId());
        c = complaintRepository.save(c);
        return ResponseEntity.ok(new ComplaintDto(c.getId(), c.getReporter().getFullName(), c.getOrderId(),
                c.getProductId(), c.getSubject(), c.getDescription(), c.getStatus(),
                c.getResolutionNote(), c.getCreatedAt()));
    }
}
