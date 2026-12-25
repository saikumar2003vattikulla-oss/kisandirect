package com.kisandirect.auth.controller;

import com.kisandirect.auth.dto.AuthDtos.PublicFarmerDto;
import com.kisandirect.auth.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/farmers")
@RequiredArgsConstructor
@Tag(name = "Farmers", description = "Public farmer profile with masked phone and farm directions")
public class FarmerPublicController {

    private final AuthService authService;

    @GetMapping("/{farmerId}")
    @Operation(summary = "Get public farmer profile (phone masked for DPDP compliance)")
    public ResponseEntity<PublicFarmerDto> getFarmer(@PathVariable UUID farmerId) {
        return ResponseEntity.ok(authService.getPublicFarmer(farmerId));
    }
}
