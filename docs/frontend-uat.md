# Frontend UAT — InsightX-Core

**Scope:** Frontend only (no backend / no worker).
**Started:** 2026-06-06
**Tester:** Youssef
**Environment:** `http://localhost:3000/` (local dev)

---

## How to read this doc

| Status | Meaning |
|--------|---------|
| 🟢 PASSED | Works as expected, approved |
| 🔴 ACTION REQUIRED | Needs a fix / change / removal |
| 🟡 PARTIAL | Works but has minor issues |
| ⚪ PENDING | Not yet tested |

> This is a living document. Each page is logged as UAT progresses. Fixes are **not** applied during UAT — they are collected here first, then actioned after the walkthrough.

---

## Progress overview

| Page / Route | Status |
|--------------|--------|
| Landing page (`/`) | 🔴 1 action required |
| Login (`/login`) | 🟢 Passed |
| Sign Up (`/signup`) | ⚪ Pending |
| Support | ⚪ Pending |
| Terms | ⚪ Pending |
| Privacy | ⚪ Pending |
| Dashboard (`/dashboard`) | ⚪ Pending |
| Analytics (`/dashboard/analytics`) | ⚪ Pending |

---

## 1. Landing Page — `http://localhost:3000/`

**Variants tested:**
- English (Light theme)
- Arabic (Dark theme)

### 🟢 PASSED (working as expected)

**Navigation & Routing**
- Header "InsightX" logo navigates to `/`
- "Login" button navigates to `/login`
- "Sign Up" button navigates to `/signup`
- Footer links (Support, Terms, Privacy) navigate to their correct respective pages
- Primary CTA "Start Analysis Free →" navigates to `/signup`
- Primary CTA "View Dashboard" navigates to `/login`

**Core Functionality**
- Language dropdown successfully switches between English and Arabic
- Theme toggle successfully switches between Light and Dark modes

**UI & Content**
- Both English (Light) and Arabic (Dark) layouts render perfectly
- Hero text approved ("Unlock the Power of AI Business Analytics...", etc.)
- All 4 feature cards and icons approved ("Easy to Start", "Deep Analytics", "Smart Forecasting", "Customer Insights")

### 🔴 ACTION REQUIRED

**LP-1 — Remove commercial trial text under the main CTA buttons**
- Must be removed completely from **both** language versions.
- Elements to remove:
  - **English:** "✓ No credit card required" and "✓ 14-day free trial"
  - **Arabic:** "✓ لا يتطلب بطاقة ائتمان" and "✓ تجربة مجانية لمدة 14 يومًا"

---

## 2. Login — `/login`

**Variants tested:**
- English (Light + Dark themes)
- Arabic (Light + Dark themes)

### 🟢 PASSED (working as expected)

**UI & Layout**
- Login card is perfectly centered and adapts cleanly to both Light and Dark themes with appropriate contrast
- English layout renders correctly LTR
- Arabic layout renders correctly RTL — including alignment of input text, labels, and footer links

**Content & Localization (i18n)**
- All text translated accurately between English ("Sign In to InsightX", "Email Address", "Password", "Log In") and Arabic ("تسجيل الدخول إلى إنسايت إكس", "البريد الإلكتروني", "كلمة المرور", "تسجيل الدخول")

**Forms & Interactive Elements**
- Email and Password inputs render correctly with their borders and focus states
- Password field obscures text and includes the "eye" icon button for visibility toggling
- "Forgot password?" / "هل نسيت كلمة المرور؟" link is visible and correctly positioned above the password input

**Routing Links**
- "Sign Up" / "إنشاء حساب" link at the bottom of the card is visible and styled correctly to navigate to the registration page

### 🔴 ACTION REQUIRED
- None visually detected — front-end rendering is solid.

---

## 3. Sign Up — `/signup`

⚪ Pending UAT

---

## 4. Support

⚪ Pending UAT

---

## 5. Terms

⚪ Pending UAT

---

## 6. Privacy

⚪ Pending UAT

---

## 7. Dashboard — `/dashboard`

⚪ Pending UAT

---

## 8. Analytics — `/dashboard/analytics`

⚪ Pending UAT

---

## Consolidated action list (to fix after UAT)

| ID | Page | Action | Priority |
|----|------|--------|----------|
| LP-1 | Landing | Remove "No credit card required" / "14-day free trial" text (EN + AR) | TBD |
