package com.kisandirect.common.config;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@Data
@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private Jwt jwt = new Jwt();
    private Cors cors = new Cors();
    private Otp otp = new Otp();
    private Cache cache = new Cache();
    private Storage storage = new Storage();
    private Payment payment = new Payment();
    private Voice voice = new Voice();
    private String bootstrapAdminPhone = "";

    @Data
    public static class Jwt {
        private String secret;
        private long accessTokenExpirationMs = 900_000L;
        private long refreshTokenExpirationMs = 2_592_000_000L;
    }

    @Data
    public static class Cors {
        private List<String> allowedOrigins = List.of("http://localhost:3000");
    }

    @Data
    public static class Otp {
        private boolean mockEnabled = true;
        private String mockCode = "123456";
        private int expiryMinutes = 5;
        private int maxAttempts = 5;
    }

    @Data
    public static class Cache {
        private long searchTtlSeconds = 120L;
    }

    @Data
    public static class Storage {
        private String provider = "mock";
        private String bucket = "kisandirect-media";
        private String cloudfrontDomain = "cdn.kisandirect.local";
    }

    @Data
    public static class Payment {
        private String provider = "mock";
        private String razorpayKeyId = "";
    }

    @Data
    public static class Voice {
        private String provider = "mock";
        private String sarvamApiKey = "";
    }
}
