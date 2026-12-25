package com.kisandirect.common.integration;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/media")
@RequiredArgsConstructor
@Tag(name = "Media", description = "Presigned S3 upload URLs for crop & review images")
public class MediaController {

    private final StorageService storageService;

    public record PresignRequest(@NotBlank String folder, @NotBlank String filename, @NotBlank String contentType) {}

    @PostMapping("/presign")
    @Operation(summary = "Get presigned upload URL for S3 + CloudFront")
    public ResponseEntity<StorageService.PresignedUpload> presign(@Valid @RequestBody PresignRequest req) {
        String safeFolder = req.folder().matches("^(products|reviews|profiles)$") ? req.folder() : "products";
        return ResponseEntity.ok(storageService.generatePresignedUploadUrl(safeFolder, req.filename(), req.contentType()));
    }
}
