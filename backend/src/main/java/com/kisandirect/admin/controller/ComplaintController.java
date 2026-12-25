package com.kisandirect.admin.controller;

import com.kisandirect.admin.controller.AdminController.ComplaintDto;
import com.kisandirect.admin.controller.AdminController.CreateComplaintRequest;
import com.kisandirect.admin.entity.Complaint;
import com.kisandirect.admin.repository.ComplaintRepository;
import com.kisandirect.auth.repository.UserRepository;
import com.kisandirect.common.exception.ResourceNotFoundException;
import com.kisandirect.common.security.UserPrincipal;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/complaints")
@RequiredArgsConstructor
@Tag(name = "Complaints", description = "Submit complaints or flag suspicious listings")
public class ComplaintController {

    private final ComplaintRepository complaintRepository;
    private final UserRepository userRepository;

    @PostMapping
    @Transactional
    @Operation(summary = "Submit a complaint or listing report (any authenticated user)")
    public ResponseEntity<ComplaintDto> submitComplaint(
            @AuthenticationPrincipal UserPrincipal principal,
            @Valid @RequestBody CreateComplaintRequest req
    ) {
        var user = userRepository.findById(principal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));
        Complaint c = Complaint.builder()
                .reporter(user)
                .orderId(req.orderId())
                .productId(req.productId())
                .subject(req.subject().trim())
                .description(req.description().trim())
                .status(Complaint.Status.OPEN)
                .build();
        c = complaintRepository.save(c);
        return ResponseEntity.ok(new ComplaintDto(c.getId(), user.getFullName(), c.getOrderId(),
                c.getProductId(), c.getSubject(), c.getDescription(), c.getStatus(),
                c.getResolutionNote(), c.getCreatedAt()));
    }
}
