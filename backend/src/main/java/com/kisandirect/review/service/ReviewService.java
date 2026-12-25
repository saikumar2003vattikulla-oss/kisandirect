package com.kisandirect.review.service;

import com.kisandirect.auth.entity.FarmerProfile;
import com.kisandirect.auth.repository.FarmerProfileRepository;
import com.kisandirect.common.exception.BadRequestException;
import com.kisandirect.common.exception.ConflictException;
import com.kisandirect.common.exception.ForbiddenException;
import com.kisandirect.common.exception.ResourceNotFoundException;
import com.kisandirect.order.entity.Order;
import com.kisandirect.order.entity.OrderStatus;
import com.kisandirect.order.repository.OrderRepository;
import com.kisandirect.review.entity.Review;
import com.kisandirect.review.repository.ReviewRepository;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ReviewService {

    public record CreateReviewRequest(
            @NotNull UUID orderId,
            @Min(1) @Max(5) int rating,
            String comment,
            List<String> imageUrls
    ) {}

    public record ReviewResponse(
            UUID id,
            UUID orderId,
            UUID productId,
            UUID farmerId,
            String buyerName,
            int rating,
            String comment,
            List<String> imageUrls,
            boolean visible,
            Instant createdAt
    ) {}

    private final ReviewRepository reviewRepository;
    private final OrderRepository orderRepository;
    private final FarmerProfileRepository farmerProfileRepository;

    @Transactional
    @CacheEvict(value = "product_search", allEntries = true)
    public ReviewResponse submitReview(UUID buyerId, CreateReviewRequest req) {
        Order order = orderRepository.findById(req.orderId())
                .orElseThrow(() -> new ResourceNotFoundException("Order not found"));

        if (!order.getBuyer().getId().equals(buyerId)) {
            throw new ForbiddenException("You can only review your own orders.");
        }
        if (order.getStatus() != OrderStatus.COMPLETED) {
            throw new BadRequestException("Verified reviews can only be submitted after order status is COMPLETED.");
        }
        if (reviewRepository.existsByOrderId(order.getId())) {
            throw new ConflictException("You have already reviewed this order.");
        }

        Review review = Review.builder()
                .order(order)
                .product(order.getProduct())
                .farmer(order.getFarmer())
                .buyer(order.getBuyer())
                .rating(req.rating())
                .comment(req.comment())
                .imageUrls(req.imageUrls() != null ? new ArrayList<>(req.imageUrls()) : new ArrayList<>())
                .visible(true)
                .build();
        review = reviewRepository.save(review);

        recalculateFarmerRating(order.getFarmer().getId());
        return toDto(review);
    }

    @Transactional
    @CacheEvict(value = "product_search", allEntries = true)
    public void recalculateFarmerRating(UUID farmerId) {
        FarmerProfile fp = farmerProfileRepository.findById(farmerId)
                .orElseThrow(() -> new ResourceNotFoundException("Farmer profile not found"));
        List<Object[]> stats = reviewRepository.computeFarmerRatingStats(farmerId);
        if (!stats.isEmpty()) {
            Object[] row = stats.get(0);
            double avg = ((Number) row[0]).doubleValue();
            int count = ((Number) row[1]).intValue();
            fp.setAverageRating(BigDecimal.valueOf(avg).setScale(2, RoundingMode.HALF_UP));
            fp.setReviewCount(count);
            farmerProfileRepository.save(fp);
        }
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> getFarmerReviews(UUID farmerId) {
        return reviewRepository.findByFarmerIdAndVisibleTrueOrderByCreatedAtDesc(farmerId)
                .stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public List<ReviewResponse> getProductReviews(UUID productId) {
        return reviewRepository.findByProductIdAndVisibleTrueOrderByCreatedAtDesc(productId)
                .stream().map(this::toDto).toList();
    }

    public ReviewResponse toDto(Review r) {
        return new ReviewResponse(
                r.getId(),
                r.getOrder().getId(),
                r.getProduct().getId(),
                r.getFarmer().getId(),
                r.getBuyer().getFullName().isBlank() ? "Verified Buyer" : r.getBuyer().getFullName(),
                r.getRating(),
                r.getComment(),
                r.getImageUrls(),
                r.isVisible(),
                r.getCreatedAt()
        );
    }
}
