package com.kisandirect.product.repository;

import com.kisandirect.product.entity.Product;
import com.kisandirect.product.entity.ProductStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface ProductRepository extends JpaRepository<Product, UUID> {

    List<Product> findByFarmerIdOrderByCreatedAtDesc(UUID farmerId);

    List<Product> findByStatusOrderByCreatedAtDesc(ProductStatus status);

    @Query(value = """
            SELECT
                p.id,
                p.farmer_id,
                fp.farm_name,
                u.full_name,
                u.phone,
                fp.verification_status,
                fp.average_rating,
                fp.review_count,
                p.crop_name_en,
                p.crop_name_te,
                p.crop_name_ta,
                p.category,
                p.description,
                p.retail_price,
                p.unit,
                p.wholesale_price,
                p.wholesale_moq,
                p.available_quantity,
                CAST(p.image_urls AS text),
                p.status,
                p.is_voice_draft,
                p.latitude,
                p.longitude,
                p.village,
                p.district,
                CASE
                    WHEN :hasCoords = true AND p.location IS NOT NULL THEN
                        CAST(ROUND(CAST(ST_Distance(CAST(p.location AS geography),
                               CAST(ST_SetSRID(ST_MakePoint(:lng, :lat), 4326) AS geography)) / 1000.0 AS numeric), 1) AS double precision)
                    ELSE NULL
                END AS distance_km,
                p.created_at
            FROM products p
            JOIN farmer_profiles fp ON fp.id = p.farmer_id
            JOIN users u ON u.id = fp.user_id
            WHERE p.status = 'ACTIVE'
              AND (:category IS NULL OR p.category = :category)
              AND (:q IS NULL OR (
                    LOWER(p.crop_name_en) LIKE LOWER(CONCAT('%', :q, '%'))
                 OR LOWER(COALESCE(p.crop_name_te, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                 OR LOWER(COALESCE(p.crop_name_ta, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                 OR LOWER(COALESCE(p.district, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                 OR LOWER(fp.farm_name) LIKE LOWER(CONCAT('%', :q, '%'))
              ))
              AND (:hasCoords = false OR :radiusMeters IS NULL OR (
                    p.location IS NOT NULL AND ST_DWithin(
                        CAST(p.location AS geography),
                        CAST(ST_SetSRID(ST_MakePoint(:lng, :lat), 4326) AS geography),
                        :radiusMeters
                    )
              ))
            ORDER BY
                CASE WHEN :sort = 'price_asc'   THEN p.retail_price END ASC NULLS LAST,
                CASE WHEN :sort = 'price_desc'  THEN p.retail_price END DESC NULLS LAST,
                CASE WHEN :sort = 'rating_desc' THEN fp.average_rating END DESC NULLS LAST,
                CASE WHEN :sort = 'distance_asc' AND :hasCoords = true THEN
                    ST_Distance(CAST(p.location AS geography),
                                CAST(ST_SetSRID(ST_MakePoint(:lng, :lat), 4326) AS geography))
                END ASC NULLS LAST,
                p.created_at DESC
            LIMIT :limit OFFSET :offset
            """, nativeQuery = true)
    List<Object[]> searchProductsSpatial(
            @Param("q") String q,
            @Param("category") String category,
            @Param("hasCoords") boolean hasCoords,
            @Param("lat") double lat,
            @Param("lng") double lng,
            @Param("radiusMeters") Double radiusMeters,
            @Param("sort") String sort,
            @Param("limit") int limit,
            @Param("offset") int offset
    );

    @Query(value = """
            SELECT COUNT(*)
            FROM products p
            JOIN farmer_profiles fp ON fp.id = p.farmer_id
            WHERE p.status = 'ACTIVE'
              AND (:category IS NULL OR p.category = :category)
              AND (:q IS NULL OR (
                    LOWER(p.crop_name_en) LIKE LOWER(CONCAT('%', :q, '%'))
                 OR LOWER(COALESCE(p.crop_name_te, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                 OR LOWER(COALESCE(p.crop_name_ta, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                 OR LOWER(COALESCE(p.district, '')) LIKE LOWER(CONCAT('%', :q, '%'))
                 OR LOWER(fp.farm_name) LIKE LOWER(CONCAT('%', :q, '%'))
              ))
              AND (:hasCoords = false OR :radiusMeters IS NULL OR (
                    p.location IS NOT NULL AND ST_DWithin(
                        CAST(p.location AS geography),
                        CAST(ST_SetSRID(ST_MakePoint(:lng, :lat), 4326) AS geography),
                        :radiusMeters
                    )
              ))
            """, nativeQuery = true)
    long countProductsSpatial(
            @Param("q") String q,
            @Param("category") String category,
            @Param("hasCoords") boolean hasCoords,
            @Param("lat") double lat,
            @Param("lng") double lng,
            @Param("radiusMeters") Double radiusMeters
    );
}
