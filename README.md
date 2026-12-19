# StudySprint — Smart Study Planner

StudySprint is a responsive, distraction-free personal study planner built for students to log study sessions, track weekly study-hour targets, spot neglected subjects, and identify areas of low confidence. All data is stored locally in the browser using `localStorage`—no account, login, backend server, or external AI service is required.

## Core Features

1. **Add Study Session (`F1`)**
   - Log a session with **Date**, **Subject** (preset common subjects + custom subject creation), **Minutes Studied**, and **Confidence Rating (1–5)**.
   - Validates against future or invalid calendar dates, empty subjects, non-integer/non-positive minutes, and out-of-range confidence values with inline error messages.
   - Generates unique IDs (`crypto.randomUUID()`) for every saved session.

2. **Saved Study History (`F2`)**
   - Displays all saved sessions sorted **newest first** (by calendar date, then creation timestamp).
   - Persists sessions, weekly goals, and custom subjects in `localStorage` across page reloads and browser restarts.

3. **Edit & Delete Records (`F3`)**
   - Edit any saved session with full validation inside an accessible dialog.
   - Delete any session after an explicit confirmation prompt.
   - Immediately recalculates dashboard totals, charts, progress bars, weakest subject, and smart alerts.

4. **Filter & Search (`F4`)**
   - Filter history by **subject**, **date range (From / To)**, and live **text search** (subject, date, or confidence label).
   - Includes a **Clear Filters** action and clear empty states for both zero records and zero filter matches.

5. **Weekly Goal & Dashboard (`F5`)**
   - Set and save a custom weekly study-hours target.
   - Computes metrics strictly over the **last 7 calendar days including today** using local calendar math:
     - Total study hours in the last 7 days
     - Progress bar toward the weekly goal (with zero-division protection)
     - Interactive **Study Time by Subject** bar chart (Last 7 Days / All Time)
     - **Weakest Subject** derived from the lowest average recorded confidence

6. **Smart Study Alerts (`F6`)**
   - **Subject Inactivity Alert:** Surfaces any subject that has not been studied for **3 or more calendar days**, based on actual saved dates.
   - **Weekly Goal Pacing Alert:** Calculates remaining hours needed to reach the weekly target.
   - Alerts dynamically update or disappear when records/goals change, and suppress false reminders when the goal is already met or when no sessions exist.

7. **Personal AI Tutor (Powered by Google Gemini)**
   - **Server-Side Gemini API (`@google/genai`)**: Secure Express route (`/api/tutor`) invoking `gemini-3.5-flash-lite` via the Interactions API without exposing API keys in client code.
   - **Subject Selection & 4 Learning Modes**: Focus on Physics, Chemistry, Mathematics, Biology, Computer Science, English, General Knowledge, or ask without a subject in *Simple Explanation*, *Detailed Learning*, *Exam Preparation*, or *Step-by-Step Solver* mode.
   - **Special Learning Actions**: Dedicated interactive prompts for *Explain This Concept*, *Give Me an Example*, *Test My Understanding*, *Give Me a Hint*, *Simplify This Answer*, and *Explain My Mistake*.
   - **Rich Study Chat**: Renders Markdown, LaTeX mathematical formulas (`KaTeX`), and formatted code blocks, with persistent conversation history across navigation switches and browser reloads.

8. **AI Textbook Library & Interactive Reader (Powered by Google Gemini)**
   - **Library & Curriculum Generator**: Supports Class 11 & 12 across CBSE/NCERT, JEE Main, and JEE Advanced, generating complete structured chapters with objectives, prerequisites, derivations, formulas (with units/dimensions), worked examples, common mistakes, exam points, and revision notes.
   - **Interactive Reading Workspace**: Includes clickable Table of Contents, reading progress tracker, bookmarks, concept highlights, saved formulas, adjustable text size, light/dark reading modes, in-chapter search, and resume-from-last-position persistence.
   - **Visual Diagrams & Practice**: Renders structured SVG coordinate plots, flow diagrams, and scientific schematics, plus end-of-topic interactive quizzes (MCQ, numerical, assertion-reasoning, conceptual, JEE Main/Advanced) with post-submission explanations and score tracking.
   - **Explain with AI & Revision Mode**: Topic-level AI assistant (*Simpler Language*, *Example*, *Step-by-Step*, *Analogy*, *JEE Prep*, *Derivation*) that preserves reading position, plus a dedicated pre-exam Revision Mode.

## Technology & Libraries Used

- **React 19** & **TypeScript** — Component-driven UI architecture and type-safe calculations
- **Express** & **`@google/genai`** — Secure server-side Gemini API proxies (`/api/tutor`, `/api/textbook/generate`, `/api/textbook/explain`)
- **Tailwind CSS v4** — Responsive warm ivory, cream, espresso, and muted sage theme
- **Recharts** — Responsive bar charts for subject time, daily rhythm, and confidence comparison
- **React Markdown / Remark Math / Rehype KaTeX** — Formatted prose, code blocks, and mathematical formulas
- **Lucide React** — Crisp UI iconography
- **Browser `localStorage`** — Client-side persistence (`studysprint_sessions_v1`, `studysprint_weekly_goal_v1`, `studysprint_custom_subjects_v1`, `studysprint_tutor_conversations_v1`, `studysprint_textbook_chapters_v1`, `studysprint_textbook_progress_v1`)
- **Vite** — Fast development server middleware and production bundler

## Project Structure

```text
server.ts                      # Express server with Gemini endpoints & Vite middleware
src/
├── components/
│   ├── AITextbookView.tsx     # AI Textbook library, curriculum generator, & saved chapters
│   ├── AITutorView.tsx        # Personal AI Tutor with modes, actions, & conversation history
│   ├── AnalyticsView.tsx      # 7-day daily rhythm & confidence breakdown charts
│   ├── DashboardView.tsx      # Weekly KPIs, subject chart, and Smart Alerts
│   ├── GoalsView.tsx          # Weekly goal setting & sample/local data management
│   ├── LogSessionView.tsx     # Dedicated study session entry page
│   ├── SessionForm.tsx        # Reusable validated form for Add & Edit
│   ├── SidebarNav.tsx         # Desktop sidebar + mobile bottom navigation bar
│   ├── StudyHistoryView.tsx   # Search, filtering, table/cards, edit & delete modals
│   ├── StudyIllustration.tsx  # Custom warm SVG emblem and desk illustration
│   ├── TextbookDiagram.tsx    # SVG renderer for coordinate plots, flowcharts, & schematics
│   ├── TextbookReaderView.tsx # Interactive textbook reader with Explain with AI & bookmarks
│   ├── TextbookRevisionView.tsx # Concise exam revision sheet & practice mode
│   ├── TopicPracticeSection.tsx # Interactive end-of-topic quiz & score tracking
│   └── TutorMessageBody.tsx   # Markdown, LaTeX math, and code block renderer
├── data/
│   └── textbookCatalog.ts     # Expandable Class 11/12, CBSE/NCERT, & JEE chapter catalog
├── types/
│   └── study.ts               # TypeScript interfaces for planner, tutor, & textbook
├── utils/
│   ├── dateUtils.ts           # DST-safe local YYYY-MM-DD calendar utilities
│   ├── storage.ts             # Safe LocalStorage wrapper & removable sample data
│   ├── studyCalculations.ts   # Validation, filtering, sorting, and alert calculations
│   └── textbookHelpers.ts     # Textbook JSON validation, normalization, & progress helpers
├── App.tsx                    # Root state & LocalStorage synchronization
├── index.css                  # Warm ivory/cream/espresso/caramel/sage theme tokens
└── main.tsx                   # React application entry point
```

## Setup & Running Locally

### Prerequisites
- Node.js `18+` and `npm`

### Installation & Development
```bash
npm install
npm run dev
```
Open `http://localhost:3000` in your browser.

### Build & Type-Check
```bash
npm run lint
npm run build
```

### Automated Verification Tests
Run the core logic verification suite (covers validation, sorting, filtering, 7-day calendar windowing, weakest subject, zero-division protection, and smart alerts):
```bash
npx tsx tests/studyCalculations.test.ts
```

## Deployment

StudySprint is a 100% static client-side React application (`npm run build` outputs to `dist/`). You can deploy the `dist/` folder directly to **GitHub Pages**, **Vercel**, **Netlify**, or **Cloudflare Pages** with zero backend configuration.
