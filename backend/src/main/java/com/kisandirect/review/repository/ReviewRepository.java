package com.kisandirect.review.repository;

import com.kisandirect.review.entity.Review;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface ReviewRepository extends JpaRepository<Review, UUID> {
    boolean existsByOrderId(UUID orderId);
    List<Review> findByFarmerIdAndVisibleTrueOrderByCreatedAtDesc(UUID farmerId);
    List<Review> findByProductIdAndVisibleTrueOrderByCreatedAtDesc(UUID productId);
    List<Review> findAllByOrderByCreatedAtDesc();

    @Query("SELECT COALESCE(AVG(r.rating), 0), COUNT(r) FROM Review r WHERE r.farmer.id = :farmerId AND r.visible = true")
    List<Object[]> computeFarmerRatingStats(@Param("farmerId") UUID farmerId);
}
