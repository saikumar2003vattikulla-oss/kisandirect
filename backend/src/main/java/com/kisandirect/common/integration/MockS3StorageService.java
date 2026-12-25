package com.kisandirect.common.integration;

import com.kisandirect.common.config.AppProperties;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class MockS3StorageService implements StorageService {

    private final AppProperties props;

    @Override
    public PresignedUpload generatePresignedUploadUrl(String folder, String filename, String contentType) {
        String safeName = filename.replaceAll("[^a-zA-Z0-9._-]", "_");
        String objectKey = folder + "/" + UUID.randomUUID() + "-" + safeName;
        String uploadUrl = "https://" + props.getStorage().getBucket() + ".s3.ap-south-1.amazonaws.com/"
                + objectKey + "?mock-presigned=true&contentType=" + contentType;
        String publicUrl = "https://" + props.getStorage().getCloudfrontDomain() + "/" + objectKey;
        log.info("[MOCK-S3] Generated presigned URL for key={}", objectKey);
        return new PresignedUpload(uploadUrl, publicUrl, objectKey, 300);
    }
}
