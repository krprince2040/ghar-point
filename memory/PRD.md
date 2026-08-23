# Ghar Point — PRD

## Original problem statement
Build "Ghar Point", a property discovery marketplace. Admin publishes listings; users browse, search, filter, view details, show interest, contact via WhatsApp, manage profile, view "My Interests". Roles: Admin + Normal User. Auth: Google + Mobile OTP (MSG91). Categories: PG, Flat, Land, Land+House. Statuses: AVAILABLE/SOLD/RENTED/INACTIVE. (Requested as native Kotlin; user agreed to build in Expo + FastAPI + MongoDB on this platform.)

## Architecture
- Frontend: Expo Router (React Native + TS), emerald Material-clean theme, Plus Jakarta Sans.
- Backend: FastAPI, MongoDB, REST under `/api`, layered UI→Context/Repo→API→DB.
- Integrations: Emergent Google Auth, MSG91 OTP (dev-mode fallback), Emergent Object Storage (images).

## User personas
- **House hunter**: browses/searches/filters, shows interest, contacts owner via WhatsApp.
- **Admin/lister**: adds/edits/deactivates properties, changes status, reviews inquiries + stats.

## Core requirements (static)
Auth (Google + OTP + admin) · Home discovery · Search · Filters · Property details · Interest (dedupe + owner notification) · WhatsApp · Profile · My Interests · Admin dashboard + property CRUD.

## Implemented (2026-06)
- [x] Backend: auth (google/otp/admin), properties CRUD + filters, interest (409 dedupe) + notifications, admin stats/interests/properties, config, image upload/serve. Seeded 6 properties + admin.
- [x] Google OAuth flow, Mobile OTP (dev-mode), admin login, secure session token storage.
- [x] Home (featured carousel, category chips, list), Search + Filter bottom sheet, Property details (gallery + map link + sticky WhatsApp/Interested bar), My Interests, Profile (edit name, role-based admin link, logout).
- [x] Admin: dashboard (stats + recent inquiries + FAB), Manage Properties (edit/status/soft-delete), Add/Edit form with device image upload, Inquiries list.
- [x] Loading/empty/error/retry states, pull-to-refresh, toasts, haptics, testIDs.
- [x] Verified: 17/17 backend pytest + all frontend flows.

## Backlog (prioritized)
- P1: Real MSG91 keys (swap dev-mode). Owner notification via FCM push. Favorites/wishlist.
- P1: Replace shadow* props with boxShadow to clear RN-web warnings.
- P2: Google Maps embed on details. Rent/Buy modes. Property sharing. Reviews. Owner registration + multi-owner.
- P2: Split server.py into routers as it grows.

## Next tasks
- Collect MSG91 `MSG91_AUTHKEY` + `MSG91_TEMPLATE_ID` from user and enable live SMS OTP.
- Add favorites and property sharing.
