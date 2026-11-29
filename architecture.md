# Architecture Document — NIIT Exam App

## 1. Hosting & Stack Decision (Azure Single-Server)
- **Hosting Platform:** **Microsoft Azure** (Azure App Service — Node.js runtime) for a short-lived (1–2 day) exam event.
- **Deployment Model:** **Single-server** (no Docker, no separate frontend server).
  - Vite builds React + TypeScript + Tailwind + shadcn/ui into `dist/`.
  - `app.js` (Express) serves `/api/*` endpoints and static `dist/` assets on the same port (`process.env.PORT`).
- **Database Choice: Supabase (Managed PostgreSQL) — Confirmed**
  - **Why Supabase over SQLite or MongoDB for Azure:**
    1. **Safe across Azure restarts:** Azure App Service containers have ephemeral local storage by default (local SQLite files can reset unless Azure Storage mounts are configured). Supabase gives a persistent managed Postgres DB in ~1 minute via `DATABASE_URL`.
    2. **Concurrency:** Handles simultaneous student logins and exam submissions cleanly with row-level transactions.
    3. **Relational Fit + Built-in GUI:** `categories`, `users`, `questions`, and `results` map naturally to Postgres tables, and Supabase's Table Editor gives a handy backup viewer/editor during the 1–2 day exam.
    4. **Zero heavy ORM:** Use the lightweight `pg` driver with parameterized SQL queries.

## 2. Database Schema (PostgreSQL / Supabase)

1. **`categories`** *(The 2 Courses)*
   - `id` (SERIAL PK)
   - `name` (TEXT UNIQUE — `'Graphic'`, `'Coding'`)
   - `question_count` (INT — `25` for Graphic, `50` for Coding)
   - `duration_minutes` (INT)

2. **`users`** *(Students + Admin)*
   - `id` (SERIAL PK)
   - `student_id` (TEXT UNIQUE NOT NULL)
   - `password_hash` (TEXT NOT NULL — `crypto.scrypt` / `bcrypt`)
   - `role` (TEXT NOT NULL — `'student' | 'admin'`)
   - `name` (TEXT NOT NULL)
   - `category_id` (INT FK -> `categories.id`, nullable for admin)
   - `exam_duration_minutes` (INT, optional per-user override or fallback to category duration)
   - `allow_reattempt` (BOOLEAN DEFAULT false — toggled by admin on technical issue)
   - `created_at` (TIMESTAMPTZ DEFAULT now())

3. **`questions`** *(Bilingual Question Bank)*
   - `id` (SERIAL PK)
   - `category_id` (INT FK -> `categories.id`)
   - `question_en` (TEXT NOT NULL)
   - `question_hi` (TEXT NOT NULL — UTF-8 Devanagari)
   - `option_a` (TEXT NOT NULL — English only)
   - `option_b` (TEXT NOT NULL — English only)
   - `option_c` (TEXT NOT NULL — English only)
   - `option_d` (TEXT NOT NULL — English only)
   - `correct_option` (CHAR(1) NOT NULL — `'A'|'B'|'C'|'D'`, **never sent before submit**)

4. **`results`** *(Exam Attempts & Submissions)*
   - `id` (SERIAL PK)
   - `user_id` (INT FK -> `users.id`)
   - `category_id` (INT FK -> `categories.id`)
   - `question_order` (JSONB NOT NULL — ordered array of `X` randomized question IDs for this attempt)
   - `answers` (JSONB DEFAULT `'{}'` — saved `{ [questionId]: 'A'|'B'|'C'|'D' }`)
   - `marked_ids` (JSONB DEFAULT `'[]'` — flagged question IDs)
   - `correct_count` (INT, nullable until submitted)
   - `total_questions` (INT NOT NULL)
   - `percentage` (NUMERIC(5,2), nullable until submitted)
   - `grade_label` (TEXT — `'Excellent' | 'Very Good' | 'Well Good' | 'Good' | 'Poor'`)
   - `is_trial` (BOOLEAN DEFAULT false — true for admin trial runs)
   - `status` (TEXT NOT NULL — `'in_progress' | 'submitted' | 'archived'`)
   - `started_at` (TIMESTAMPTZ DEFAULT now())
   - `submitted_at` (TIMESTAMPTZ, nullable)

> **Note:** Current question index (`1/25`, `1/50`) is **not** stored in the DB — it lives in React UI state only.

## 3. System Boundaries & Data Flow
1. **Login (`POST /api/auth/login`):** Validates `student_id` + `password`, sets `HttpOnly` signed session cookie.
2. **Pre-Exam Info (`GET /api/exam/info`):** Returns student info (`name`, `student_id`, `course/category`, `duration_minutes`, `question_count`, existing attempt status).
3. **Start / Resume Exam (`POST /api/exam/start`):**
   - If student already has a `submitted` attempt and `allow_reattempt === false` (and `role !== 'admin'`), block retake and route to results.
   - If `allow_reattempt === true`, archive prior attempt, reset `allow_reattempt = false`, and start a fresh attempt.
   - If an `in_progress` attempt exists (e.g., browser refresh), resume the exact `question_order`, `answers`, `marked_ids`, and server-computed `remaining_seconds`.
   - Otherwise, randomly sample `question_count` (`25` or `50`) questions from `questions` for the student's `category_id`, persist `question_order`, and return questions **stripped of `correct_option`**.
4. **Save Answer / Mark (`PATCH /api/exam/progress`):** Saves selected option & marked state in `results` so refreshing never loses progress.
5. **Submit Exam (`POST /api/exam/submit`):**
   - **Manual trigger only (no auto-submit at 00:00).**
   - Verifies attempt is `in_progress` and all `total_questions` are answered.
   - Grades answers against `questions.correct_option` **on the server**, computes `percentage` and `grade_label`, sets `status = 'submitted'` and `submitted_at = now()`.
6. **Result & Review (`GET /api/exam/result`):** Accessible only after submission; returns score, percentage, `grade_label`, and per-question review including `correct_option`.
7. **Admin Endpoints (`/api/admin/*`):** Protected by `role === 'admin'`: manage categories, create/list students, grant re-attempt (`allow_reattempt = true`), manage questions, view results.

## 4. Security Architecture
- **Zero Answer Leakage:** `correct_option` never leaves the server while `status === 'in_progress'`.
- **Server-Side Grading & Attempt Lock:** Score and grade label are computed strictly on the server; `submitted` rows are immutable.
- **Auth & Cookies:** Passwords hashed (`scrypt`/`bcrypt`); signed session token in `HttpOnly`, `SameSite=Lax`, `Secure` (HTTPS in Azure) cookie.
- **Role & Ownership Enforcement:** Admin middleware checks `role === 'admin'`; student endpoints scope strictly by `req.user.id`.
- **SQL & Input Safety:** Parameterized `pg` queries only, login rate-limiting, UTF-8 encoding for Hindi text.
