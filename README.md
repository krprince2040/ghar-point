# Ghar Point — Property Marketplace

A property discovery marketplace (PG / Flat / Land / Land+House) where an admin publishes listings and users browse, search, filter, view details, show interest, and contact via WhatsApp.

Built as: **Expo (React Native + TypeScript)** frontend · **FastAPI** backend · **MongoDB**. The backend is a clean REST layer (all routes under `/api`) designed to be swappable with a Spring Boot service later — the app never talks to any provider directly.

## Architecture
```
frontend/
  app/                     # expo-router screens (file-based routes)
    (tabs)/                # Home | Search | Interests | Profile
    auth/                  # login, otp
    property/[id].tsx      # property details
    admin/                 # dashboard, properties, property-form, interests (role-guarded)
  src/
    api/                   # centralized API client + typed repositories (no fetch in UI)
    context/               # AuthContext (Google + OTP + admin), ToastContext
    components/            # PropertyCard, FilterSheet, StatusBadge, States, etc.
    theme/                 # emerald design tokens
    types/                 # shared DTOs / enums
    utils/                 # format, whatsapp, upload, storage
backend/
  server.py                # FastAPI: auth, properties, interests, admin, config, uploads
```
Flow: **UI → Context/Repository → API client → FastAPI → MongoDB**. Business logic stays out of screens.

## Configuration points
All secrets live in `backend/.env` only (never in the app bundle):

| Key | Purpose |
|-----|---------|
| `MONGO_URL`, `DB_NAME` | Database (managed) |
| `JWT_SECRET`, `JWT_EXPIRE_DAYS` | Session tokens |
| `MSG91_AUTHKEY`, `MSG91_TEMPLATE_ID` | MSG91 OTP — placeholders trigger DEV-mode OTP; set real values to enable SMS |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Admin login |
| `DEFAULT_WHATSAPP_NUMBER` | Fallback WhatsApp contact (currently `916303766372`) |
| `EMERGENT_LLM_KEY` | Object storage for property image uploads |

Frontend reads only `EXPO_PUBLIC_BACKEND_URL` (API base = `${EXPO_PUBLIC_BACKEND_URL}/api`).

### Backend API
```
POST /api/auth/request-otp        POST /api/auth/verify-otp
POST /api/auth/session (Google)   POST /api/auth/admin-login
GET  /api/auth/me                 POST /api/auth/logout
GET  /api/properties              GET  /api/properties/{id}
POST /api/properties (admin)      PUT  /api/properties/{id} (admin)
PATCH /api/properties/{id}/status DELETE /api/properties/{id} (soft)
POST /api/properties/{id}/interest
GET  /api/users/me/interests      PUT /api/users/me
GET  /api/admin/stats             GET /api/admin/interests
GET  /api/admin/properties        GET /api/admin/notifications
GET  /api/config                  POST /api/upload   GET /api/files/{path}
```

## Auth
- **Google** — Emergent-managed OAuth (name, email, picture).
- **Mobile OTP** — MSG91 on the backend; DEV-mode fallback returns a testable OTP until real keys are added.
- **Admin** — email/password (see `memory/test_credentials.md`).

## WhatsApp
`whatsapp://send?phone=<number>&text=<prefilled>` with `wa.me` fallback if the app isn't installed. Number is per-property (`owner_phone`) with a configurable default.

## Notifications
Interest creates a `notifications` record (owner-scoped, decoupled from UI) so **Firebase Cloud Messaging** can be layered on later without touching screens.

## Designed for future features
Rent/Buy modes, PG availability, owner registration, chat, FCM push, favorites, reviews, verification, payments, Google Maps, and AI recommendations — all fit the existing layered structure.
