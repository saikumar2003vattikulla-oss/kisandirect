# KisanDirect — Farmer-to-Buyer Marketplace (India)

V1 Modular Monolith connecting verified farmers directly with end users and bulk retailers across Andhra Pradesh & Telangana.

## Tech Stack
- **Backend (`/backend`):** Java 21, Spring Boot 3.4, Spring Security (JWT + Refresh rotation), Spring Data JPA, Hibernate Spatial (PostGIS), Redis caching, Flyway migrations, Springdoc OpenAPI.
- **Database:** PostgreSQL 16 + PostGIS 3.4 (`ST_DWithin` / `ST_Distance` on geography-cast GiST index + `pg_trgm` multilingual search).
- **Frontend (`/frontend`):** Next.js 15 (App Router, TypeScript), Tailwind CSS v4, `next-intl` (English `en`, Telugu `te`, Tamil `ta`), installable PWA.
- **Mocked Integration Interfaces (`com.kisandirect.common.integration`):**
  - `SmsOtpService` → `MockSmsOtpService` (dev OTP: `123456`)
  - `StorageService` → `MockS3StorageService` (presigned S3 + CloudFront URLs)
  - `PaymentService` → `MockRazorpayPaymentService` (UPI / advance intent)
  - `VoiceAiService` → `MockSarvamVoiceAiService` (Telugu/Tamil/English STT/TTS & tool-calling stub)
  - `MapsService` → direct Google Maps directions deep links

## Quick Start (Docker Compose)
```bash
cp .env.example .env
docker-compose up --build
```
- **Frontend PWA:** http://localhost:3000
- **Backend API:** http://localhost:8080/api/v1
- **Swagger / OpenAPI:** http://localhost:8080/swagger-ui.html

## Admin Setup (Real Account)
Set `BOOTSTRAP_ADMIN_PHONE` in `.env` (or Render/AWS Secrets Manager) to your real mobile number (e.g., `+919876543210`). When that number signs up/signs in via OTP, it is automatically granted the `ADMIN` role to verify farmers and moderate complaints.

No static demo users, products, orders, or reviews remain in the database (`V3__remove_demo_data.sql` removes all initial sample rows).

## External Provider Keys (For Full Production)
Plug your real API keys into `.env` / cloud env vars and replace the mock adapters under `com.kisandirect.common.integration`:
- **SMS OTP:** Set `ENABLE_MOCK_OTP=false` and implement `SmsOtpService` (MSG91 / Twilio / AWS SNS).
- **Payments:** Implement `PaymentService` with `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET`.
- **Image Uploads:** Implement `StorageService` with `AWS_S3_BUCKET` + `AWS_CLOUDFRONT_DOMAIN`.
- **Regional Voice AI:** Implement `VoiceAiService` with `SARVAM_AI_API_KEY`.

## Modular Backend Packages
- `auth`: OTP login, JWT rotation, user profile, farmer verification profile, public masked farmer endpoint
- `product`: Multilingual CRUD, PostGIS spatial search, Redis caching, voice-draft placeholder
- `order`: Transactional order placement with `@Version` optimistic locking, retail/wholesale MOQ validation, Google Maps URLs
- `review`: Verified reviews only for `COMPLETED` orders, automatic farmer rating recalculation
- `admin`: Farmer verification, product/review moderation, complaints resolution
- `voice`: `/api/v1/voice/command` stub contract for Sarvam AI tool-calling (`create_draft_listing`, `get_user_orders`, `search_nearby_products`)
- `common`: Security, JWT, CORS, Redis config, OpenAPI, global exception handling, phone masker (DPDP Act), integration mocks
