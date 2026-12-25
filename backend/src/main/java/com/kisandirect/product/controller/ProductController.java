package com.kisandirect.product.controller;

import com.kisandirect.common.security.UserPrincipal;
import com.kisandirect.common.util.PageResponse;
import com.kisandirect.product.dto.ProductDtos.*;
import com.kisandirect.product.entity.ProductCategory;
import com.kisandirect.product.service.ProductService;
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
@RequestMapping("/api/v1/products")
@RequiredArgsConstructor
@Tag(name = "Products & Discovery", description = "PostGIS geospatial search, Redis caching, and farmer listings")
public class ProductController {

    private final ProductService productService;

    @GetMapping
    @Operation(summary = "Search produce by crop name, category, distance radius (km), and sort order")
    public ResponseEntity<PageResponse<ProductResponse>> search(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) ProductCategory category,
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng,
            @RequestParam(required = false) Double radiusKm,
            @RequestParam(defaultValue = "distance_asc") String sort,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size
    ) {
        return ResponseEntity.ok(productService.search(q, category, lat, lng, radiusKm, sort, page, size));
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get product detail with optional buyer coordinates for distance calculation")
    public ResponseEntity<ProductResponse> getById(
            @PathVariable UUID id,
            @RequestParam(required = false) Double lat,
            @RequestParam(required = false) Double lng
    ) {
        return ResponseEntity.ok(productService.getById(id, lat, lng));
    }

    @GetMapping("/mine")
    @PreAuthorize("hasRole('FARMER')")
    @Operation(summary = "List authenticated farmer's produce (including drafts)")
    public ResponseEntity<List<ProductResponse>> myListings(@AuthenticationPrincipal UserPrincipal principal) {
        return ResponseEntity.ok(productService.getFarmerListings(principal.getId()));
    }

    @PostMapping
    @PreAuthorize("hasRole('FARMER')")
    @Operation(summary = "Create a new produce listing")
    public ResponseEntity<ProductResponse> create(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateProductRequest req
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productService.create(principal.getId(), req));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasRole('FARMER')")
    @Operation(summary = "Update a produce listing or publish a voice draft")
    public ResponseEntity<ProductResponse> update(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id,
            @Valid @RequestBody UpdateProductRequest req
    ) {
        return ResponseEntity.ok(productService.update(principal.getId(), id, req));
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("hasRole('FARMER')")
    @Operation(summary = "Archive a produce listing")
    public ResponseEntity<Void> archive(
            @AuthenticationPrincipal UserPrincipal principal,
            @PathVariable UUID id
    ) {
        productService.archive(principal.getId(), id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/voice-draft")
    @PreAuthorize("hasRole('FARMER')")
    @Operation(summary = "Parse regional voice/transcript into a DRAFT listing (Sarvam AI placeholder)")
    public ResponseEntity<VoiceListingDraftResponse> createVoiceDraft(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody VoiceListingDraftRequest req
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productService.createVoiceDraft(principal.getId(), req));
    }
}
