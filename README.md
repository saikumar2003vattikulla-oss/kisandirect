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

## Demo Accounts (Seed Data, OTP: `123456`)
| Role | Name | Mobile | Location |
|------|------|--------|----------|
| FARMER | Ramesh Reddy | `9848011111` | Medchal, Telangana |
| FARMER | Lakshmi Devi | `9848022222` | Tenali, Guntur, AP |
| FARMER | Venkatesh Naidu | `9848033333` | Vijayawada, AP |
| END_USER | Priya Sharma | `9000011111` | Banjara Hills, Hyderabad |
| RETAILER | Balaji Fresh Mart | `9000022222` | Gachibowli, Hyderabad |
| ADMIN | KisanDirect Admin | `9999900000` | Hyderabad |

## Modular Backend Packages
- `auth`: OTP login, JWT rotation, user profile, farmer verification profile, public masked farmer endpoint
- `product`: Multilingual CRUD, PostGIS spatial search, Redis caching, voice-draft placeholder
- `order`: Transactional order placement with `@Version` optimistic locking, retail/wholesale MOQ validation, Google Maps URLs
- `review`: Verified reviews only for `COMPLETED` orders, automatic farmer rating recalculation
- `admin`: Farmer verification, product/review moderation, complaints resolution
- `voice`: `/api/v1/voice/command` stub contract for Sarvam AI tool-calling (`create_draft_listing`, `get_user_orders`, `search_nearby_products`)
- `common`: Security, JWT, CORS, Redis config, OpenAPI, global exception handling, phone masker (DPDP Act), integration mocks
