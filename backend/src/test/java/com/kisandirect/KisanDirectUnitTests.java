package com.kisandirect;

import com.kisandirect.common.util.GeoUtils;
import com.kisandirect.common.util.PhoneMasker;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class KisanDirectUnitTests {

    @Test
    void masksIndianPhoneForDpdpCompliance() {
        assertEquals("+91 ******3210", PhoneMasker.mask("+919876543210"));
        assertEquals("+919876543210", PhoneMasker.normalizeIndianPhone("98765 43210"));
    }

    @Test
    void computesHyderabadToMedchalDistance() {
        double km = GeoUtils.haversineKm(17.3850, 78.4867, 17.6297, 78.4814);
        assertTrue(km > 25 && km < 30, "Expected ~27 km, got " + km);
    }
}
