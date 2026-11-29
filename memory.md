# Project Memory — NIIT Exam App

## Project Metadata
- **Name:** `niit-exam-app` (from `package.json`)
- **Author:** Suraj Maurya
- **Repo Root:** `d:\1. PROGRAMING WORKSPACE\1.Projects\100 Days of Projects\76.OFFICAL TEST APP`
- **Event Scope:** One-time exam application (~1–2 days, single exam event) hosted on **Azure**.

## Confirmed Decisions & Constraints
1. **Stack & Hosting:** Single-server **Node.js/Express (`app.js`)** serving built **React + TypeScript + Tailwind CSS + shadcn/ui (`dist/`)** + `/api/*` on **Azure App Service** (no Docker).
2. **Database:** **Supabase (PostgreSQL)** (`pg` driver + `DATABASE_URL`).
3. **2 Categories = 2 Courses (30 minutes exam duration):**
   - **Course 1 (Graphic Designing — Photoshop, Illustrator, Graphic Design):** Draws **25 random questions** (pool ~50).
   - **Course 2 (Front-End Web Development & Software Engineering — HTML, CSS, JS, software basics, networking, internet):** Draws **50 random questions** (pool 50+).
   - Randomized order per student.
4. **Exam Runner UX:**
   - **Top-Left:** Countdown Timer + Question Count (`1/25`, `1/50` — UI-only, not in DB) + Light/Dark Theme toggle button (**Dark mode default**).
   - **Visual Style:** Subtle **glassmorphic modern UI** (deep dark canvas with soft top radial glow, translucent `backdrop-blur` cards with `1px` hairline borders, high-contrast typography & pill controls, `#3b82f6` primary accent).
   - **Top-Right:** Logo.
   - **Body:** Left = English + Hindi question; Right = 4 English-only options.
   - **3-second auto-advance** after choosing an option (cancelled on manual navigation).
   - **Bottom-Right `Submit` button:** Locked through `49/50` (incomplete), unlocks when all questions are answered; checks marked questions before finalizing; **no auto-submit at `00:00`**.
5. **Result & Certificate:**
   - Result page displays a **graph/chart** (percentage, correct, incorrect), **Download PDF Certificate** button, and a **color-coded clickable question box grid** (shows question + student answer + correct answer).
   - **PDF Certificate:** Downloadable by every submitting student; displays **`Excellent` / `Very Good` / `Well Good` / `Good` / `Poor`** (no percentage).
6. **Auth & Admin:**
   - Admin credentials loaded from `.env` initially (and stored/editable in DB later).
   - Admin creates students (10-digit Student ID, password, course) and can edit any student detail/password and unlock re-attempts.
   - Admin has trial exam mode; students get 1 attempt unless unlocked by admin.
   - Re-login on a new session starts from the beginning (unless already submitted).
7. **Execution Order:**
   1. Student 4-screen UI with temporary JS mock data
   2. Node/Express server (`app.js`)
   3. Supabase PostgreSQL integration
   4. Admin pages (using user's upcoming reference)

## Pending Items
- Final Course 1 & Course 2 display names.
- Exact `00:00` timer indicator, certificate % cutoffs, institute logo/name, and Admin Dashboard reference.
