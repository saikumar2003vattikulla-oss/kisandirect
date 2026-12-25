-- KisanDirect V1 Initial Schema
-- PostgreSQL 16 + PostGIS 3.4 + pg_trgm

CREATE EXTENSION IF NOT EXISTS postgis;
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. USERS
-- ---------------------------------------------------------------------------
CREATE TABLE users (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone              VARCHAR(15)  NOT NULL UNIQUE,
    full_name          VARCHAR(120) NOT NULL DEFAULT '',
    role               VARCHAR(20)  NOT NULL CHECK (role IN ('FARMER', 'END_USER', 'RETAILER', 'ADMIN')),
    preferred_language VARCHAR(5)   NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'te', 'ta')),
    latitude           DOUBLE PRECISION,
    longitude          DOUBLE PRECISION,
    location           geometry(Point, 4326),
    address            TEXT,
    is_active          BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_users_role ON users (role);
CREATE INDEX idx_users_location_gist ON users USING GIST (CAST(location AS geography));

-- ---------------------------------------------------------------------------
-- 2. OTP VERIFICATIONS
-- ---------------------------------------------------------------------------
CREATE TABLE otp_verifications (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    phone      VARCHAR(15)  NOT NULL,
    otp_hash   VARCHAR(128) NOT NULL,
    expires_at TIMESTAMPTZ  NOT NULL,
    attempts   INT          NOT NULL DEFAULT 0,
    verified   BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_otp_phone_created ON otp_verifications (phone, created_at DESC);

-- ---------------------------------------------------------------------------
-- 3. REFRESH TOKENS
-- ---------------------------------------------------------------------------
CREATE TABLE refresh_tokens (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID         NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    token_hash VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ  NOT NULL,
    revoked    BOOLEAN      NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_refresh_tokens_user ON refresh_tokens (user_id);

-- ---------------------------------------------------------------------------
-- 4. FARMER PROFILES
-- ---------------------------------------------------------------------------
CREATE TABLE farmer_profiles (
    id                  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id             UUID         NOT NULL UNIQUE REFERENCES users (id) ON DELETE CASCADE,
    farm_name           VARCHAR(160) NOT NULL,
    village             VARCHAR(120) NOT NULL,
    district            VARCHAR(120) NOT NULL,
    state               VARCHAR(80)  NOT NULL DEFAULT 'Andhra Pradesh',
    verification_status VARCHAR(20)  NOT NULL DEFAULT 'PENDING'
                        CHECK (verification_status IN ('PENDING', 'VERIFIED', 'REJECTED')),
    verified_at         TIMESTAMPTZ,
    verified_by         UUID REFERENCES users (id),
    average_rating      NUMERIC(3, 2) NOT NULL DEFAULT 0.00,
    review_count        INT           NOT NULL DEFAULT 0,
    created_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_farmer_verification ON farmer_profiles (verification_status);
CREATE INDEX idx_farmer_rating ON farmer_profiles (average_rating DESC);
CREATE INDEX idx_farmer_district ON farmer_profiles (district);

-- ---------------------------------------------------------------------------
-- 5. PRODUCTS
-- ---------------------------------------------------------------------------
CREATE TABLE products (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    farmer_id          UUID           NOT NULL REFERENCES farmer_profiles (id) ON DELETE CASCADE,
    crop_name_en       VARCHAR(160)   NOT NULL,
    crop_name_te       VARCHAR(160),
    crop_name_ta       VARCHAR(160),
    category           VARCHAR(20)    NOT NULL CHECK (category IN ('VEGETABLES', 'PULSES', 'GRAINS', 'OTHERS')),
    description        TEXT,
    retail_price       NUMERIC(12, 2) NOT NULL CHECK (retail_price > 0),
    unit               VARCHAR(20)    NOT NULL CHECK (unit IN ('KG', 'QUINTAL', 'BUNDLE', 'DOZEN')),
    wholesale_price    NUMERIC(12, 2) CHECK (wholesale_price IS NULL OR wholesale_price > 0),
    wholesale_moq      NUMERIC(12, 2) CHECK (wholesale_moq IS NULL OR wholesale_moq > 0),
    available_quantity NUMERIC(12, 2) NOT NULL CHECK (available_quantity >= 0),
    image_urls         JSONB          NOT NULL DEFAULT '[]'::jsonb,
    status             VARCHAR(25)    NOT NULL DEFAULT 'ACTIVE'
                       CHECK (status IN ('DRAFT', 'ACTIVE', 'OUT_OF_STOCK', 'MODERATION_HOLD', 'ARCHIVED')),
    is_voice_draft     BOOLEAN        NOT NULL DEFAULT FALSE,
    latitude           DOUBLE PRECISION,
    longitude          DOUBLE PRECISION,
    location           geometry(Point, 4326),
    village            VARCHAR(120),
    district           VARCHAR(120),
    version            BIGINT         NOT NULL DEFAULT 0,
    created_at         TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

-- Spatial index using geography cast for exact meter/km ST_DWithin & ST_Distance queries
CREATE INDEX idx_products_location_gist ON products USING GIST (CAST(location AS geography)) WHERE status = 'ACTIVE';
CREATE INDEX idx_products_active_category_price ON products (category, retail_price) WHERE status = 'ACTIVE';
CREATE INDEX idx_products_farmer ON products (farmer_id, status);
CREATE INDEX idx_products_crop_en_trgm ON products USING GIN (crop_name_en gin_trgm_ops);
CREATE INDEX idx_products_crop_te_trgm ON products USING GIN (crop_name_te gin_trgm_ops);
CREATE INDEX idx_products_crop_ta_trgm ON products USING GIN (crop_name_ta gin_trgm_ops);

-- ---------------------------------------------------------------------------
-- 6. ORDERS
-- ---------------------------------------------------------------------------
CREATE TABLE orders (
    id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_number       VARCHAR(32)    NOT NULL UNIQUE,
    product_id         UUID           NOT NULL REFERENCES products (id),
    buyer_id           UUID           NOT NULL REFERENCES users (id),
    farmer_id          UUID           NOT NULL REFERENCES farmer_profiles (id),
    order_tier         VARCHAR(15)    NOT NULL DEFAULT 'RETAIL' CHECK (order_tier IN ('RETAIL', 'WHOLESALE')),
    fulfillment_type   VARCHAR(20)    NOT NULL CHECK (fulfillment_type IN ('DELIVERY', 'FARM_PICKUP')),
    quantity           NUMERIC(12, 2) NOT NULL CHECK (quantity > 0),
    unit_price         NUMERIC(12, 2) NOT NULL CHECK (unit_price > 0),
    total_amount       NUMERIC(12, 2) NOT NULL CHECK (total_amount > 0),
    payment_status     VARCHAR(20)    NOT NULL DEFAULT 'PENDING'
                       CHECK (payment_status IN ('PENDING', 'PAID', 'FAILED', 'REFUNDED')),
    payment_reference  VARCHAR(120),
    status             VARCHAR(25)    NOT NULL DEFAULT 'PENDING'
                       CHECK (status IN ('PENDING', 'CONFIRMED', 'OUT_FOR_DELIVERY', 'READY_FOR_PICKUP', 'COMPLETED', 'CANCELLED')),
    delivery_address   TEXT,
    delivery_latitude  DOUBLE PRECISION,
    delivery_longitude DOUBLE PRECISION,
    notes              TEXT,
    created_at         TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at         TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_orders_buyer ON orders (buyer_id, created_at DESC);
CREATE INDEX idx_orders_farmer ON orders (farmer_id, status, created_at DESC);
CREATE INDEX idx_orders_status ON orders (status);

-- ---------------------------------------------------------------------------
-- 7. REVIEWS (Verified: one review per COMPLETED order)
-- ---------------------------------------------------------------------------
CREATE TABLE reviews (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id   UUID        NOT NULL UNIQUE REFERENCES orders (id) ON DELETE CASCADE,
    product_id UUID        NOT NULL REFERENCES products (id),
    farmer_id  UUID        NOT NULL REFERENCES farmer_profiles (id),
    buyer_id   UUID        NOT NULL REFERENCES users (id),
    rating     INT         NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment    TEXT,
    image_urls JSONB       NOT NULL DEFAULT '[]'::jsonb,
    is_visible BOOLEAN     NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_reviews_farmer_visible ON reviews (farmer_id, is_visible, created_at DESC);
CREATE INDEX idx_reviews_product ON reviews (product_id, is_visible);

-- ---------------------------------------------------------------------------
-- 8. COMPLAINTS (Admin moderation)
-- ---------------------------------------------------------------------------
CREATE TABLE complaints (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reporter_id     UUID        NOT NULL REFERENCES users (id),
    order_id        UUID REFERENCES orders (id),
    product_id      UUID REFERENCES products (id),
    subject         VARCHAR(200) NOT NULL,
    description     TEXT         NOT NULL,
    status          VARCHAR(20)  NOT NULL DEFAULT 'OPEN'
                    CHECK (status IN ('OPEN', 'IN_REVIEW', 'RESOLVED', 'DISMISSED')),
    resolution_note TEXT,
    resolved_by     UUID REFERENCES users (id),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_complaints_status ON complaints (status, created_at DESC);

-- ---------------------------------------------------------------------------
-- 9. VOICE LOGS (Sarvam AI stub audit)
-- ---------------------------------------------------------------------------
CREATE TABLE voice_logs (
    id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id       UUID REFERENCES users (id),
    language      VARCHAR(5)  NOT NULL DEFAULT 'en',
    input_type    VARCHAR(15) NOT NULL DEFAULT 'TEXT',
    transcript    TEXT        NOT NULL,
    intent        VARCHAR(50),
    tool_called   VARCHAR(80),
    response_text TEXT,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_voice_logs_user ON voice_logs (user_id, created_at DESC);
