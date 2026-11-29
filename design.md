# Design Specification — NIIT Exam App

## 1. UI Stack & Component Structure
- **Framework:** React + TypeScript (Vite)
- **Styling:** Tailwind CSS (`@theme inline`) + **shadcn/ui** structure (`src/components/ui/`, `src/lib/utils.ts`)
- **Theme Behavior:**
  - Supports both **Light** and **Dark** mode.
  - **Default:** **Dark mode** (`.dark` enabled by default).
  - **Theme Switcher:** Light/Dark toggle button on the **top-left** alongside Timer & Question Count.
- **Visual Direction (Glassmorphic Modern UI — User Reference):**
  - Deep dark canvas (`#0a0a0c` / `#171717`) with a soft top-center radial ambient glow.
  - **Glassmorphic surfaces:** Translucent cards and option rows (`bg-card/70 backdrop-blur-md`) with crisp `1px` hairline borders (`border-white/10` in dark mode, `border-border` in light mode) and subtle hover lift.
  - **High-contrast typography & pills:** Crisp bold headings paired with muted subtitles, clean pill tabs/badges (high-contrast active pill), and `#3b82f6` primary blue accents for CTAs, active selections, and result charts.

## 2. Theme Tokens (CSS Variables)

```css
:root {
  --card: #ffffff;
  --ring: #3b82f6;
  --input: #e5e7eb;
  --muted: #f9fafb;
  --accent: #e0f2fe;
  --border: #e5e7eb;
  --radius: 0.375rem;
  --chart-1: #3b82f6;
  --chart-2: #2563eb;
  --chart-3: #1d4ed8;
  --chart-4: #1e40af;
  --chart-5: #1e3a8a;
  --popover: #ffffff;
  --primary: #3b82f6;
  --sidebar: #f9fafb;
  --font-mono: JetBrains Mono, monospace;
  --font-sans: Inter, sans-serif;
  --secondary: #f3f4f6;
  --background: #ffffff;
  --font-serif: Source Serif 4, serif;
  --foreground: #333333;
  --destructive: #ef4444;
  --sidebar-ring: #3b82f6;
  --sidebar-accent: #e0f2fe;
  --sidebar-border: #e5e7eb;
  --card-foreground: #333333;
  --sidebar-primary: #3b82f6;
  --muted-foreground: #6b7280;
  --accent-foreground: #1e3a8a;
  --popover-foreground: #333333;
  --primary-foreground: #ffffff;
  --sidebar-foreground: #333333;
  --secondary-foreground: #4b5563;
  --destructive-foreground: #ffffff;
  --sidebar-accent-foreground: #1e3a8a;
  --sidebar-primary-foreground: #ffffff;
}

.dark {
  --card: #262626;
  --ring: #3b82f6;
  --input: #404040;
  --muted: #1f1f1f;
  --accent: #1e3a8a;
  --border: #404040;
  --radius: 0.375rem;
  --chart-1: #60a5fa;
  --chart-2: #3b82f6;
  --chart-3: #2563eb;
  --chart-4: #1d4ed8;
  --chart-5: #1e40af;
  --popover: #262626;
  --primary: #3b82f6;
  --sidebar: #171717;
  --secondary: #262626;
  --background: #171717;
  --foreground: #e5e5e5;
  --destructive: #ef4444;
  --sidebar-ring: #3b82f6;
  --sidebar-accent: #1e3a8a;
  --sidebar-border: #404040;
  --card-foreground: #e5e5e5;
  --sidebar-primary: #3b82f6;
  --muted-foreground: #a3a3a3;
  --accent-foreground: #bfdbfe;
  --popover-foreground: #e5e5e5;
  --primary-foreground: #ffffff;
  --sidebar-foreground: #e5e5e5;
  --secondary-foreground: #e5e5e5;
  --destructive-foreground: #ffffff;
  --sidebar-accent-foreground: #bfdbfe;
  --sidebar-primary-foreground: #ffffff;
}

@theme inline {
  --color-card: var(--card);
  --color-ring: var(--ring);
  --color-input: var(--input);
  --color-muted: var(--muted);
  --color-accent: var(--accent);
  --color-border: var(--border);
  --color-radius: var(--radius);
  --color-chart-1: var(--chart-1);
  --color-chart-2: var(--chart-2);
  --color-chart-3: var(--chart-3);
  --color-chart-4: var(--chart-4);
  --color-chart-5: var(--chart-5);
  --color-popover: var(--popover);
  --color-primary: var(--primary);
  --color-sidebar: var(--sidebar);
  --color-font-mono: var(--font-mono);
  --color-font-sans: var(--font-sans);
  --color-secondary: var(--secondary);
  --color-background: var(--background);
  --color-font-serif: var(--font-serif);
  --color-foreground: var(--foreground);
  --color-destructive: var(--destructive);
  --color-sidebar-ring: var(--sidebar-ring);
  --color-sidebar-accent: var(--sidebar-accent);
  --color-sidebar-border: var(--sidebar-border);
  --color-card-foreground: var(--card-foreground);
  --color-sidebar-primary: var(--sidebar-primary);
  --color-muted-foreground: var(--muted-foreground);
  --color-accent-foreground: var(--accent-foreground);
  --color-popover-foreground: var(--popover-foreground);
  --color-primary-foreground: var(--primary-foreground);
  --color-sidebar-foreground: var(--sidebar-foreground);
  --color-secondary-foreground: var(--secondary-foreground);
  --color-destructive-foreground: var(--destructive-foreground);
  --color-sidebar-accent-foreground: var(--sidebar-accent-foreground);
  --color-sidebar-primary-foreground: var(--sidebar-primary-foreground);
}
```

## 3. Screens & Component Specs

### Global Header / Top Bar
- **Top-Left:** Countdown Timer (`font-mono`), Question Count (`1/25`, `1/50`, `font-mono`), and Light/Dark Theme toggle button.
- **Top-Right:** Logo.

### Screen 1: Student Login (Adapted from `sign-in-1.tsx`)
- Centered `Card` (`max-w-sm`) with entrance animation (`fade-in-0 zoom-in-95 slide-in-from-bottom-4 duration-500`).
- Logo + Title + Subtitle.
- **Fields (only):** User ID (`student_id`), Password, and primary `Login` button.

### Screen 2: Pre-Exam Info Page
- Centered `Card` displaying: Name, Student ID, Course/Category, Exam Time (`30 min`), Total Questions (`25` or `50`), and `Start Exam` button.

### Screen 3: Exam Runner (Single Reusable Component)
- **Left Column (`Card`):** Question text in **English**, followed below by **Hindi** (Devanagari-compatible font).
- **Right Column:** 4 MCQ option cards (**English only**).
  - Selecting an option highlights/saves it and **auto-advances to the next question after 3 seconds** (cancelled if user clicks `Previous` / `Next` / `Mark` within 3 seconds; does not advance past last question).
- **Bottom Bar:**
  - Left/Center: `Previous`, `Next`, `Mark`.
  - **Bottom-Right:** `Submit` button — **locked** until all questions (`25/25` or `50/50`) are answered, then **unlocks**. Checks marked questions before final submit; **no auto-submit at `00:00`**.

### Screen 4: Result, Graph, Question Review & PDF Certificate
- **Score Graph & Summary:** Visual chart showing **percentage score**, **correct count**, and **incorrect count** (using `--chart-1..5` / `--destructive` tokens).
- **Question Box Container:** Grid of numbered boxes (`1..X`), color-coded for **correct** vs **incorrect**. Clicking any box opens that question showing the student's chosen answer and the **correct answer**.
- **Download Certificate (PDF):** Available to **all** submitting students; exports a **PDF** displaying **`Excellent` / `Very Good` / `Well Good` / `Good` / `Poor`** (using `--font-serif` `Source Serif 4`) and **hides percentage** on the certificate.

### Screen 5: Admin Dashboard (Last Phase)
- **Pending Design:** User will share a reference for the admin dashboard.
