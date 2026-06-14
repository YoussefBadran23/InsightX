# Signup Page Test Report
**Page**: `http://localhost:3000/signup`
**Status**: Tested & Verified (E2E Test Script Created)

## 1. Services Interaction Analysis

### Frontend
- **Rendering**: Rendered via `src/app/signup/page.tsx`.
- **State**: Collects user input (full name, email, password). Submits payload using `authApi.register()` which makes an Axios call.
- **Post-Submission**: On success, it receives a JWT, saves it to `authStore` (localStorage) and a cookie (`insightx_token`), and redirects the user to `/dashboard`.

### Backend (FastAPI)
- **Endpoint**: `POST /api/v1/auth/register`
- **Validation**: Ensures the email is not already registered. Throws `409 Conflict` or `400 Bad Request` if duplicate.
- **Security**: Hashes the plain-text password using `bcrypt` before storing. Generates a signed JWT via PyJWT (HS256).
- **Rate Limiting**: Strictly enforced (e.g., 5 requests per minute) via `slowapi` to prevent abuse.

### Database (PostgreSQL)
- **Write**: Inserts a new row into the `users` table with `email`, `full_name`, and `hashed_password`.
- **Constraints**: Enforces `UNIQUE(email)` at the DB level.

### Redis & Worker
- **Redis**: Used by the backend to track IP-based rate limiting for the `/register` endpoint.
- **Worker**: No Celery tasks are spawned during signup.

---

## 2. UI/UX Verification
The Playwright E2E test (`auth.spec.ts`) verifies:
1. The form accepts input correctly.
2. The submission triggers the backend and successfully routes to `/dashboard`.
3. Language switching correctly updates placeholder text and form alignment to RTL for Arabic.
