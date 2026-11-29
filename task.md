# Task Tracker — NIIT Exam App

## Phase 1: Decisions & Setup
- [x] Capture product, architecture, security, and theme requirements (`prd.md`, `architecture.md`, `rules.md`, `design.md`, `task.md`, `memory.md`)
- [x] Confirm **Supabase (PostgreSQL)** + **Azure App Service (1 server)** + **30-min duration**
- [x] Confirm UX details: PDF certificate, 3s auto-advance, bottom-right locked->unlocked Submit, top-left Timer+Count+Theme toggle / top-right Logo, Result graph + color-coded question boxes, `.env` admin login
- [x] Confirm build sequence: **1) Student 4-screen UI (temp JS data) -> 2) Node/Express Server -> 3) Supabase DB -> 4) Admin pages**
- [ ] Confirm course display names, `00:00` timer UI, certificate cutoffs/branding, and receive Admin Dashboard reference

## Phase 2: Student 4-Screen UI (with Temporary JS Data) — FIRST BUILD STEP
- [x] Scaffold Vite + React + TypeScript + Tailwind v4 (`@theme inline`) + shadcn/ui (`src/components/ui/`), default Dark mode + Light/Dark toggle
- [x] Create temporary JS mock dataset (bilingual Graphic 25 Qs & Coding 50 Qs + sample student)
- [x] Screen 1: Login (`LoginForm` adapted from `sign-in-1.tsx` — User ID + Password + Login)
- [x] Screen 2: Pre-Exam Info Page (`name`, `student_id`, `course`, `30 min`, `25`/`50` questions)
- [x] Screen 3: Single reusable Exam Runner (Top-left Timer/Count/Theme toggle, Top-right Logo, Split EN+HI / 4 EN options, 3s auto-advance, Bottom `Previous`/`Next`/`Mark` + bottom-right locked->unlocked `Submit` + marked check)
- [x] Screen 4: Result Page (Score/Correct/Incorrect chart, color-coded clickable question review boxes, PDF Certificate download without %)

## Phase 3: Node.js / Express Server (`app.js`)
- [x] Set up Express in `app.js` serving built React `dist/` + `/api/*`
- [x] Implement `.env`-seeded Admin auth + `HttpOnly` cookie sessions + password hashing + rate limiting
- [x] Implement exam APIs (`/start`, `/progress`, `/submit`, `/result`, zero pre-submit answer leakage, server-side grading)

## Phase 4: Supabase PostgreSQL Integration
- [x] Connect `pg` to Supabase `DATABASE_URL` and create schema (`categories`, `users`, `questions`, `results`)
- [x] Replace temporary JS store with Supabase queries & verify persistence (auto-selects Postgres when `DATABASE_URL` is set, seeded memory fallback locally)

## Phase 5: Admin Pages & Final Verification
- [x] Build Admin Dashboard (Analytics + line/course charts, Students CRUD with `122026XXXX`/`exam@123`/contact/dob/results, Courses & bilingual Question Bank CRUD, Server/Website Health, Trial Exam & Logout)
- [x] Run automated checks (auth, zero answer leakage, 25/50 sampling, server grading, attempt lock/reset) and Azure production build check
