# Momentum AI: frontend

Next.js frontend for **Momentum AI**, an app that turns a learning goal into a
week-by-week, day-by-day roadmap, tracks your progress with streaks and a
GitHub-style activity heatmap, and answers questions with a **RAG assistant**
grounded in your roadmap and your own learning materials, with citations.

- **Live app:** https://momentum-ai-frontend.vercel.app
- **Backend (FastAPI, RAG, evaluation):** [nihaar06/Momentum-AI](https://github.com/nihaar06/Momentum-AI)

---

## Features

| | |
|---|---|
| **Sign-in** | Google OAuth or an email magic link (Supabase Auth). Every API call sends the session's access token; an expired session signs you out and returns you to login. |
| **Dashboard** | Stats (active roadmaps, tasks completed, current and longest streak), a **GitHub-style activity heatmap** of the last year, roadmap cards with progress, and **Today's focus**: each roadmap's current day, ready to tick off. |
| **Generate** | Describe a goal (or pick an example), set the duration, daily hours and level; progress messages show while the plan is written. |
| **Roadmap and weeks** | Overall and weekly progress, with "Continue here" on the current week. The week view groups tasks by day, with effort and category tags, a progress bar that stays in view, and previous/next week links. |
| **AI assistant** | A chat that knows where you are in your roadmap: no week or day pickers. Answers render Markdown, cite sources inline `[n]`, and list the cited roadmap tasks and material passages (with page or section). |
| **Learning materials** | Drag and drop PDF, Markdown or text files (up to 10 MB) or add a link. Status updates live from Processing to Ready (or Failed, with the reason); remove a material at any time. |
| **Feel** | Responsive from phone to wide screens, smooth fade and lift transitions, loading skeletons, optimistic updates that revert only the change that failed, keyboard focus styles, and support for reduced motion. |

---

## Tech stack

- **Next.js 16** (App Router) and **React 19**, written in TypeScript
- **Tailwind CSS v4**, with a dark zinc theme, frosted "glass" cards and blue accents; Geist font
- **Supabase JS** for authentication
- A small typed API client (`lib/api.ts`) that attaches the bearer token and handles 401s
- Hosted on **Vercel**, which builds every push and deploys `master` to production

---

## Pages

| Route | Page |
|---|---|
| `/` | Redirects to the dashboard or to login |
| `/login` | Google or magic-link sign-in |
| `/dashboard` | Stats, heatmap, roadmaps, Today's focus |
| `/generate` | Create a roadmap |
| `/roadmap/[id]/weeks` | Roadmap overview by week |
| `/roadmap/[id]/week/[week]` | Tasks of one week, by day |
| `/roadmap/[id]/materials` | Upload and manage learning materials |
| `/assistant` | Chat with the RAG assistant |

---

## Project structure

```
app/                    pages (App Router)
components/
  nav.tsx               sticky navigation with a mobile menu
  page-shell.tsx        page frame, header, progress bar, spinner
  activity-heatmap.tsx  contribution heatmap (responsive cells, portalled tooltip)
  markdown.tsx          safe Markdown renderer for answers (no innerHTML)
lib/
  api.ts                apiFetch / apiJson: base URL, bearer token, 401 handling
  activity.ts           completions per day, streaks, heatmap grid
  supabase.ts           Supabase client
  types.ts              API response types
middleware.ts           security headers (CSP allows only this app, the API and Supabase)
```

---

## How it talks to the backend

- Every request goes through `apiFetch`. It reads the current Supabase session
  and sends `Authorization: Bearer <access token>`. The backend verifies the
  token and takes the user from it, so the frontend never sends a user ID.
- A **401** response signs you out and redirects to `/login`.
- The assistant sends only `{ roadmap_id, input_data }`. The backend infers
  your current day, retrieves relevant tasks and material passages (hybrid
  vector and keyword search), and returns the answer with numbered sources.
- Uploads are `multipart/form-data`. The materials page polls every 3 seconds
  while anything is still processing.

---

## Environment variables

Create `.env.local` in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<supabase anon key>
NEXT_PUBLIC_API_URL=http://localhost:10000      # or https://momentum-ai-fb1g.onrender.com
```

These are public by design: they are bundled for the browser. Data stays
protected by Supabase row-level security and by the backend's token checks.
`NEXT_PUBLIC_API_URL` is also added to the Content Security Policy
(`connect-src`), so a wrong value shows up as blocked requests in the browser
console.

For Google sign-in, enable the Google provider in Supabase Auth, and add your
site URL (e.g. `http://localhost:3000`) to the allowed redirect URLs.

---

## Local development

Requires Node.js 20 or later and a running backend (see the backend README).

```bash
npm install
npm run dev        # http://localhost:3000
npm run lint
npx tsc --noEmit   # type check
npm run build      # production build
```

The backend allows CORS from `http://localhost:3000` and the production site.

---

## Deployment

Vercel builds every branch (preview URLs) and deploys `master` to production.
Set the three environment variables in the Vercel project for all
environments.

**Release order:** merge and deploy backend changes first, then the frontend
that depends on them.

---

## Testing

The production app was tested end to end in the browser against written test
briefs, covering every page at desktop and phone widths. A second round
checked grounding with planted facts: questions answered correctly and cited
when the material was uploaded, forgotten once it was removed, isolated per
roadmap, with prompt injection ignored. Retrieval quality is measured by the
backend's benchmark (`evals/` in the backend repo).
