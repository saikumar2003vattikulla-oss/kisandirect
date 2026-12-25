package com.kisandirect.common.integration;

public interface StorageService {
    record PresignedUpload(String uploadUrl, String publicUrl, String objectKey, long expiresInSeconds) {}

    /**
     * Generates a presigned upload URL for Amazon S3 + CloudFront CDN delivery.
     */
    PresignedUpload generatePresignedUploadUrl(String folder, String filename, String contentType);
}
