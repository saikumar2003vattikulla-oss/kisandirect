package com.kisandirect.order.repository;

import com.kisandirect.order.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface OrderRepository extends JpaRepository<Order, UUID> {
    List<Order> findByBuyerIdOrderByCreatedAtDesc(UUID buyerId);
    List<Order> findByFarmerIdOrderByCreatedAtDesc(UUID farmerId);
}
