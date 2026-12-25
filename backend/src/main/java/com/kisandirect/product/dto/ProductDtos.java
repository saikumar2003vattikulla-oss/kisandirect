package com.kisandirect.product.dto;

import com.kisandirect.auth.entity.VerificationStatus;
import com.kisandirect.product.entity.ProductCategory;
import com.kisandirect.product.entity.ProductStatus;
import com.kisandirect.product.entity.ProductUnit;
import jakarta.validation.constraints.*;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class ProductDtos {
    private ProductDtos() {}

    public record ProductResponse(
            UUID id,
            UUID farmerId,
            String farmName,
            String farmerName,
            String maskedFarmerPhone,
            VerificationStatus farmerVerificationStatus,
            BigDecimal farmerRating,
            int farmerReviewCount,
            String cropNameEn,
            String cropNameTe,
            String cropNameTa,
            ProductCategory category,
            String description,
            BigDecimal retailPrice,
            ProductUnit unit,
            BigDecimal wholesalePrice,
            BigDecimal wholesaleMoq,
            BigDecimal availableQuantity,
            List<String> imageUrls,
            ProductStatus status,
            boolean voiceDraft,
            Double latitude,
            Double longitude,
            String village,
            String district,
            Double distanceKm,
            String farmDirectionsUrl,
            Instant createdAt
    ) {}

    public record CreateProductRequest(
            @NotBlank(message = "English crop name is required")
            String cropNameEn,
            String cropNameTe,
            String cropNameTa,
            @NotNull(message = "Category is required")
            ProductCategory category,
            String description,
            @NotNull @DecimalMin("0.01")
            BigDecimal retailPrice,
            @NotNull(message = "Unit is required")
            ProductUnit unit,
            @DecimalMin("0.01")
            BigDecimal wholesalePrice,
            @DecimalMin("0.01")
            BigDecimal wholesaleMoq,
            @NotNull @DecimalMin("0.0")
            BigDecimal availableQuantity,
            List<String> imageUrls,
            Boolean publishImmediately,
            Boolean voiceDraft
    ) {}

    public record UpdateProductRequest(
            String cropNameEn,
            String cropNameTe,
            String cropNameTa,
            ProductCategory category,
            String description,
            @DecimalMin("0.01")
            BigDecimal retailPrice,
            ProductUnit unit,
            @DecimalMin("0.01")
            BigDecimal wholesalePrice,
            @DecimalMin("0.01")
            BigDecimal wholesaleMoq,
            @DecimalMin("0.0")
            BigDecimal availableQuantity,
            List<String> imageUrls,
            ProductStatus status
    ) {}

    public record VoiceListingDraftRequest(
            String transcript,
            String audioBase64,
            @Pattern(regexp = "^(en|te|ta)$")
            String language
    ) {}

    public record VoiceListingDraftResponse(
            UUID draftProductId,
            String cropNameEn,
            String cropNameTe,
            String cropNameTa,
            ProductCategory category,
            BigDecimal suggestedQuantity,
            BigDecimal suggestedRetailPrice,
            ProductUnit unit,
            String rawTranscript,
            double confidence,
            String message
    ) {}
}
