package com.kisandirect.product.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kisandirect.auth.entity.FarmerProfile;
import com.kisandirect.auth.entity.User;
import com.kisandirect.auth.entity.VerificationStatus;
import com.kisandirect.auth.repository.FarmerProfileRepository;
import com.kisandirect.common.exception.BadRequestException;
import com.kisandirect.common.exception.ForbiddenException;
import com.kisandirect.common.exception.ResourceNotFoundException;
import com.kisandirect.common.integration.MapsService;
import com.kisandirect.common.integration.VoiceAiService;
import com.kisandirect.common.util.GeoUtils;
import com.kisandirect.common.util.PageResponse;
import com.kisandirect.common.util.PhoneMasker;
import com.kisandirect.product.dto.ProductDtos.*;
import com.kisandirect.product.entity.Product;
import com.kisandirect.product.entity.ProductCategory;
import com.kisandirect.product.entity.ProductStatus;
import com.kisandirect.product.entity.ProductUnit;
import com.kisandirect.product.repository.ProductRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class ProductService {

    private final ProductRepository productRepository;
    private final FarmerProfileRepository farmerProfileRepository;
    private final MapsService mapsService;
    private final VoiceAiService voiceAiService;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    @Cacheable(
            value = "product_search",
            key = "(#q ?: '') + ':' + (#category ?: 'ALL') + ':' + (#lat ?: 'X') + ':' + (#lng ?: 'X') + ':' + (#radiusKm ?: 'X') + ':' + (#sort ?: 'distance_asc') + ':' + #page + ':' + #size"
    )
    public PageResponse<ProductResponse> search(
            String q,
            ProductCategory category,
            Double lat,
            Double lng,
            Double radiusKm,
            String sort,
            int page,
            int size
    ) {
        int safeSize = Math.min(Math.max(size, 1), 50);
        int safePage = Math.max(page, 0);
        boolean hasCoords = lat != null && lng != null;
        double safeLat = hasCoords ? lat : 0.0;
        double safeLng = hasCoords ? lng : 0.0;
        Double radiusMeters = (hasCoords && radiusKm != null && radiusKm > 0) ? radiusKm * 1000.0 : null;
        String cleanQ = (q == null || q.isBlank()) ? null : q.trim();
        String catStr = category == null ? null : category.name();
        String sortKey = (sort == null || sort.isBlank()) ? (hasCoords ? "distance_asc" : "rating_desc") : sort;

        List<Object[]> rows = productRepository.searchProductsSpatial(
                cleanQ, catStr, hasCoords, safeLat, safeLng, radiusMeters, sortKey, safeSize, safePage * safeSize
        );
        long total = productRepository.countProductsSpatial(
                cleanQ, catStr, hasCoords, safeLat, safeLng, radiusMeters
        );

        List<ProductResponse> items = rows.stream().map(this::mapNativeRow).toList();
        return PageResponse.of(items, safePage, safeSize, total);
    }

    @Transactional(readOnly = true)
    public ProductResponse getById(UUID productId, Double buyerLat, Double buyerLng) {
        Product p = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));
        Double distKm = (buyerLat != null && buyerLng != null && p.getLatitude() != null && p.getLongitude() != null)
                ? GeoUtils.haversineKm(buyerLat, buyerLng, p.getLatitude(), p.getLongitude())
                : null;
        return toDto(p, distKm);
    }

    @Transactional(readOnly = true)
    public List<ProductResponse> getFarmerListings(UUID farmerUserId) {
        FarmerProfile fp = farmerProfileRepository.findByUserId(farmerUserId)
                .orElseThrow(() -> new ResourceNotFoundException("Farmer profile not found"));
        return productRepository.findByFarmerIdOrderByCreatedAtDesc(fp.getId())
                .stream()
                .map(p -> toDto(p, null))
                .toList();
    }

    @Transactional
    @CacheEvict(value = "product_search", allEntries = true)
    public ProductResponse create(UUID farmerUserId, CreateProductRequest req) {
        FarmerProfile fp = farmerProfileRepository.findByUserId(farmerUserId)
                .orElseThrow(() -> new BadRequestException("Farmer profile required to list produce"));
        User farmerUser = fp.getUser();

        boolean publish = req.publishImmediately() == null || req.publishImmediately();
        ProductStatus status = publish
                ? (req.availableQuantity().compareTo(BigDecimal.ZERO) > 0 ? ProductStatus.ACTIVE : ProductStatus.OUT_OF_STOCK)
                : ProductStatus.DRAFT;

        Product product = Product.builder()
                .farmer(fp)
                .cropNameEn(req.cropNameEn().trim())
                .cropNameTe(req.cropNameTe())
                .cropNameTa(req.cropNameTa())
                .category(req.category())
                .description(req.description())
                .retailPrice(req.retailPrice())
                .unit(req.unit())
                .wholesalePrice(req.wholesalePrice())
                .wholesaleMoq(req.wholesaleMoq())
                .availableQuantity(req.availableQuantity())
                .imageUrls(req.imageUrls() != null ? new ArrayList<>(req.imageUrls()) : new ArrayList<>())
                .status(status)
                .voiceDraft(Boolean.TRUE.equals(req.voiceDraft()))
                .latitude(farmerUser.getLatitude())
                .longitude(farmerUser.getLongitude())
                .location(GeoUtils.toPoint(farmerUser.getLatitude(), farmerUser.getLongitude()))
                .village(fp.getVillage())
                .district(fp.getDistrict())
                .build();

        return toDto(productRepository.save(product), null);
    }

    @Transactional
    @CacheEvict(value = "product_search", allEntries = true)
    public ProductResponse update(UUID farmerUserId, UUID productId, UpdateProductRequest req) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));
        if (!product.getFarmer().getUser().getId().equals(farmerUserId)) {
            throw new ForbiddenException("You can only edit your own listings");
        }
        if (req.cropNameEn() != null && !req.cropNameEn().isBlank()) product.setCropNameEn(req.cropNameEn().trim());
        if (req.cropNameTe() != null) product.setCropNameTe(req.cropNameTe());
        if (req.cropNameTa() != null) product.setCropNameTa(req.cropNameTa());
        if (req.category() != null) product.setCategory(req.category());
        if (req.description() != null) product.setDescription(req.description());
        if (req.retailPrice() != null) product.setRetailPrice(req.retailPrice());
        if (req.unit() != null) product.setUnit(req.unit());
        if (req.wholesalePrice() != null) product.setWholesalePrice(req.wholesalePrice());
        if (req.wholesaleMoq() != null) product.setWholesaleMoq(req.wholesaleMoq());
        if (req.availableQuantity() != null) {
            product.setAvailableQuantity(req.availableQuantity());
            if (req.availableQuantity().compareTo(BigDecimal.ZERO) == 0 && product.getStatus() == ProductStatus.ACTIVE) {
                product.setStatus(ProductStatus.OUT_OF_STOCK);
            } else if (req.availableQuantity().compareTo(BigDecimal.ZERO) > 0 && product.getStatus() == ProductStatus.OUT_OF_STOCK) {
                product.setStatus(ProductStatus.ACTIVE);
            }
        }
        if (req.imageUrls() != null) product.setImageUrls(new ArrayList<>(req.imageUrls()));
        if (req.status() != null && req.status() != ProductStatus.MODERATION_HOLD) {
            product.setStatus(req.status());
            if (req.status() == ProductStatus.ACTIVE) {
                product.setVoiceDraft(false);
            }
        }
        return toDto(productRepository.save(product), null);
    }

    @Transactional
    @CacheEvict(value = "product_search", allEntries = true)
    public void archive(UUID farmerUserId, UUID productId) {
        Product product = productRepository.findById(productId)
                .orElseThrow(() -> new ResourceNotFoundException("Product not found"));
        if (!product.getFarmer().getUser().getId().equals(farmerUserId)) {
            throw new ForbiddenException("You can only archive your own listings");
        }
        product.setStatus(ProductStatus.ARCHIVED);
        productRepository.save(product);
    }

    @Transactional
    public VoiceListingDraftResponse createVoiceDraft(UUID farmerUserId, VoiceListingDraftRequest req) {
        FarmerProfile fp = farmerProfileRepository.findByUserId(farmerUserId)
                .orElseThrow(() -> new BadRequestException("Farmer profile required"));
        String lang = req.language() != null ? req.language() : fp.getUser().getPreferredLanguage();
        String transcript = (req.transcript() != null && !req.transcript().isBlank())
                ? req.transcript().trim()
                : voiceAiService.speechToText(req.audioBase64(), lang);

        VoiceAiService.ParsedListingDraft parsed = voiceAiService.parseListingTranscript(transcript, lang);
        ProductCategory category = ProductCategory.valueOf(parsed.category());
        ProductUnit unit = ProductUnit.valueOf(parsed.unit());

        Product draft = Product.builder()
                .farmer(fp)
                .cropNameEn(parsed.cropNameEn())
                .cropNameTe(parsed.cropNameTe())
                .cropNameTa(parsed.cropNameTa())
                .category(category)
                .description("Voice draft: " + transcript)
                .retailPrice(parsed.retailPrice())
                .unit(unit)
                .availableQuantity(parsed.quantity())
                .imageUrls(new ArrayList<>())
                .status(ProductStatus.DRAFT)
                .voiceDraft(true)
                .latitude(fp.getUser().getLatitude())
                .longitude(fp.getUser().getLongitude())
                .location(GeoUtils.toPoint(fp.getUser().getLatitude(), fp.getUser().getLongitude()))
                .village(fp.getVillage())
                .district(fp.getDistrict())
                .build();
        draft = productRepository.save(draft);

        return new VoiceListingDraftResponse(
                draft.getId(),
                parsed.cropNameEn(),
                parsed.cropNameTe(),
                parsed.cropNameTa(),
                category,
                parsed.quantity(),
                parsed.retailPrice(),
                unit,
                transcript,
                parsed.confidence(),
                "Draft created from voice input. Please review and confirm before publishing."
        );
    }

    public ProductResponse toDto(Product p, Double distanceKm) {
        FarmerProfile fp = p.getFarmer();
        User u = fp.getUser();
        return new ProductResponse(
                p.getId(),
                fp.getId(),
                fp.getFarmName(),
                u.getFullName(),
                PhoneMasker.mask(u.getPhone()),
                fp.getVerificationStatus(),
                fp.getAverageRating(),
                fp.getReviewCount(),
                p.getCropNameEn(),
                p.getCropNameTe(),
                p.getCropNameTa(),
                p.getCategory(),
                p.getDescription(),
                p.getRetailPrice(),
                p.getUnit(),
                p.getWholesalePrice(),
                p.getWholesaleMoq(),
                p.getAvailableQuantity(),
                p.getImageUrls(),
                p.getStatus(),
                p.isVoiceDraft(),
                p.getLatitude(),
                p.getLongitude(),
                p.getVillage(),
                p.getDistrict(),
                distanceKm,
                mapsService.buildDirectionsUrl(p.getLatitude(), p.getLongitude()),
                p.getCreatedAt()
        );
    }

    private ProductResponse mapNativeRow(Object[] r) {
        Double lat = r[21] == null ? null : ((Number) r[21]).doubleValue();
        Double lng = r[22] == null ? null : ((Number) r[22]).doubleValue();
        Instant created = r[26] instanceof Timestamp ts ? ts.toInstant() : (Instant) r[26];
        return new ProductResponse(
                (UUID) r[0],
                (UUID) r[1],
                (String) r[2],
                (String) r[3],
                PhoneMasker.mask((String) r[4]),
                VerificationStatus.valueOf((String) r[5]),
                (BigDecimal) r[6],
                ((Number) r[7]).intValue(),
                (String) r[8],
                (String) r[9],
                (String) r[10],
                ProductCategory.valueOf((String) r[11]),
                (String) r[12],
                (BigDecimal) r[13],
                ProductUnit.valueOf((String) r[14]),
                (BigDecimal) r[15],
                (BigDecimal) r[16],
                (BigDecimal) r[17],
                parseJsonList((String) r[18]),
                ProductStatus.valueOf((String) r[19]),
                Boolean.TRUE.equals(r[20]),
                lat,
                lng,
                (String) r[23],
                (String) r[24],
                r[25] == null ? null : ((Number) r[25]).doubleValue(),
                mapsService.buildDirectionsUrl(lat, lng),
                created
        );
    }

    private List<String> parseJsonList(String json) {
        if (json == null || json.isBlank()) return Collections.emptyList();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }
}
