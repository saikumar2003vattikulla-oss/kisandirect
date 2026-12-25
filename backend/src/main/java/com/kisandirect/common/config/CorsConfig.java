package com.kisandirect.common.config;

import lombok.RequiredArgsConstructor;
import org.springframework.boot.web.servlet.FilterRegistrationBean;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;
import org.springframework.web.filter.CorsFilter;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

@Configuration
@RequiredArgsConstructor
public class CorsConfig {

    private final AppProperties props;

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        Set<String> allowedPatterns = new LinkedHashSet<>();

        // Always allow local dev, explicit Vercel deployment, and Vercel preview URLs
        allowedPatterns.add("http://localhost:3000");
        allowedPatterns.add("http://127.0.0.1:3000");
        allowedPatterns.add("https://kisandirect-8fiyyv74o-kisandirect1.vercel.app");
        allowedPatterns.add("https://*.vercel.app");

        // Merge any origins configured via CORS_ALLOWED_ORIGINS
        if (props.getCors().getAllowedOrigins() != null) {
            for (String raw : props.getCors().getAllowedOrigins()) {
                if (raw == null) continue;
                String cleaned = raw.trim();
                while (cleaned.endsWith("/")) {
                    cleaned = cleaned.substring(0, cleaned.length() - 1);
                }
                if (!cleaned.isEmpty()) {
                    allowedPatterns.add(cleaned);
                }
            }
        }

        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(List.copyOf(allowedPatterns));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"));
        config.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept", "Accept-Language", "Origin", "X-Requested-With"));
        config.setExposedHeaders(List.of("Authorization"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }

    /**
     * Runs CorsFilter at HIGHEST_PRECEDENCE — before Spring Security, JWT auth,
     * and route-level guards — so OPTIONS preflight requests always return 200 OK.
     */
    @Bean
    public FilterRegistrationBean<CorsFilter> corsFilterRegistration(CorsConfigurationSource corsConfigurationSource) {
        FilterRegistrationBean<CorsFilter> bean =
                new FilterRegistrationBean<>(new CorsFilter(corsConfigurationSource));
        bean.setOrder(Ordered.HIGHEST_PRECEDENCE);
        return bean;
    }
}
