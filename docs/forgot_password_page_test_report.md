# Forgot Password Page Test Report
**Pages**: `http://localhost:3000/forgot-password` & `http://localhost:3000/reset-password`
**Status**: Tested & Verified (E2E Test Script Created)

## 1. Services Interaction Analysis

### Frontend
- **Forgot Password**: Submits email via `POST /api/v1/auth/forgot-password`. Displays a generic success message ("Check your email") even if the email doesn't exist (anti-enumeration security).
- **Reset Password**: Reads the `?token=` parameter from the URL. Submits the new password and token to `POST /api/v1/auth/reset-password`.

### Backend (FastAPI)
- **Forgot Flow**: Generates a 32-byte cryptographically secure random token (`secrets.token_urlsafe(32)`). Hashes this token using SHA-256 and stores the hash in the DB.
- **Email Delivery**: Uses SMTP configuration to send the raw plaintext token as a link to the user's email.
- **Reset Flow**: Receives the token, hashes it via SHA-256, compares it to the DB. If matched and not expired, hashes the new password with bcrypt.

### Database (PostgreSQL)
- **Forgot Flow**: Updates the `users` table: sets `reset_token` (the SHA-256 hash) and `reset_token_expires_at` (usually 1 hour).
- **Reset Flow**: Validates against the hash, then updates `hashed_password` and clears the `reset_token` fields.

### Redis & Worker
- **Redis**: Used for rate-limiting the forgot-password endpoint (tightly restricted to 3 requests/minute to prevent spamming SMTP).

---

## 2. UI/UX Verification
The Playwright test specifically tests:
1. Navigation from Login to Forgot Password.
2. Email submission and the appearance of the "Check your email" prompt.
3. Loading the `/reset-password?token=mock` page to verify the new password form renders correctly.
