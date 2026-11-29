# Product Requirements Document (PRD) — NIIT Exam App

## 1. Product Goal & Context
Provide a secure, single-event online MCQ exam web application (built for a **1–2 day live exam**, hosted on **Azure**) where students log in, verify their profile, complete a randomized bilingual MCQ exam, review their answers with visual score graphs, and download a PDF certificate.

## 2. Target Users
- **Students:** Log in with `student_id` + `password`, confirm their course/exam details, take the exam, review answers, and download their PDF certificate.
- **Admin:** Configured initially via `.env` (and DB-editable later). Creates student accounts, sets/edits any student detail or password, manages the 2 categories/courses and bilingual questions, runs trial exams, and can unlock a **re-attempt** if a technical issue occurs.

## 3. Categories / Courses (Admin-Managed in DB)
The **2 categories ARE the 2 courses** (both **30 minutes** exam duration):
1. **Course 1 — Graphic Designing** *(Photoshop, Illustrator, Graphic Design — exact display name TBD)*: Draws **25 random questions** from ~50-question pool.
2. **Course 2 — Front-End Web Development & Software Engineering** *(HTML, CSS, JS, software creation basics, networking, internet — exact display name TBD)*: Draws **50 random questions** from 50+ question pool.

- Question selection and order are **randomized per student**, so two students taking the exam simultaneously do not see the same question sequence.

## 4. Core User Flow (4 Student Screens)

### Screen 1: Student Login
- Fields: **User ID (`student_id` — 10-digit ID in production)**, **Password**, and **Login** button only.
- Authenticates against server-side credentials and sets a secure `HttpOnly` session cookie.

### Screen 2: Pre-Exam Confirmation
- Displays student & exam details before starting:
  - Student Name
  - Student ID
  - Course / Category
  - Exam Time / Duration (`30 min`)
  - Total Questions (`25` or `50`)
- **Start Exam** button starts the exam.

### Screen 3: Exam Runner (Single Reusable Component)
- **Top Bar:**
  - **Left:** Countdown Timer + Question Count (`1/25`, `1/50` — UI state only, not in DB) + Light/Dark Theme toggle button.
  - **Right:** Logo.
- **Main Split View (Single Reusable Component):**
  - **Left Side:** Question in **English**, followed by **Hindi**.
  - **Right Side:** 4 MCQ options (**English only**).
- **Auto-Advance Behavior:**
  - After selecting an option, automatically advance to the next question after **3 seconds** (cancelled if the user manually clicks `Previous`, `Next`, or `Mark` within those 3 seconds; does not advance past the last question).
- **Bottom Bar:**
  - `Previous`, `Next`, `Mark` (flag/unflag for review).
  - **Bottom-Right `Submit` button:** Initially **locked/disabled** (e.g., through `49/50`), and **unlocks** once all `X` questions (`25/25` or `50/50`) are answered.
  - **No auto-submit:** Exam must **not** auto-submit when the timer reaches `00:00`.
  - **Pre-submit check:** Before final submission, check if any question is marked for review and navigate/prompt the student to review marked questions first.

### Screen 4: Result, Graph, Question Review & PDF Certificate
- **Score Graph & Summary:**
  - Visual **chart/graph** showing percentage score, correct count, and incorrect count.
- **Question Review Container:**
  - Grid of clickable question boxes (`1..X`), color-coded for **correct** vs **incorrect**.
  - Clicking a question box displays the question, the student's chosen answer, and the **correct answer**.
- **Download Certificate (PDF):**
  - Available to **every student who submits the exam**.
  - Exports a **PDF** showing qualitative performance (**`Excellent`**, **`Very Good`**, **`Well Good`**, **`Good`**, or **`Poor`**) — **does NOT print the percentage** on the certificate.

## 5. Attempt, Security & Admin Rules
- **Strict 1-Attempt Rule:** Each student gets **1 attempt** (unless Admin enables a re-attempt for technical issues).
- **Session / Re-login Behavior:** Re-logging in restarts the client flow from the beginning (unless already submitted -> show result; server-side timer/attempt rules to be enforced cleanly).
- **Admin Trial Mode:** Admin account can run trial exams without permanent lockout.

## 6. Minor Details Still Open
1. Exact final names for Course 1 and Course 2.
2. Timer `00:00` visual behavior (e.g., `"Time Over"` badge while keeping manual `Submit`).
3. Percentage cutoffs for the 5 certificate remarks + Institute name/logo/signatory.
4. Question/student CSV/JSON bulk upload & optional tab-switch/copy restrictions.
5. Admin Dashboard reference (to be shared before Phase 4).
