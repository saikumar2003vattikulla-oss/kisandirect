package com.kisandirect.common.integration;

import org.springframework.stereotype.Service;

@Service
public class MapsService {

    /**
     * Builds direct Google Maps turn-by-turn navigation link for buyers (to farm) and farmers (to buyer).
     */
    public String buildDirectionsUrl(Double destinationLat, Double destinationLng) {
        if (destinationLat == null || destinationLng == null) {
            return null;
        }
        return String.format("https://www.google.com/maps/dir/?api=1&destination=%.6f,%.6f",
                destinationLat, destinationLng);
    }
}
