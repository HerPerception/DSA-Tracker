# DSA Practice Tracker

A private, two-person web app for practising data structures and algorithms with an accountability partner. Solve a problem, defend your solution, and have your partner review it, much like a pull request.

## How it works

1. Open your current topic and choose a problem.
2. Solve it on LeetCode or HackerRank.
3. Submit a defence explaining your approach.
4. Your partner accepts it or asks for changes with a reason.
5. Your next topic unlocks when all your problems in the current topic are accepted.

## Stack

Next.js, Supabase (auth and database), and Vercel.

## Setup

Requires Node.js 20.9 or later and npm.

```bash
npm install
npm run dev
```

Copy `.env.example` to `.env.local` and add your Supabase project URL and publishable key. In Supabase Auth settings, disable public sign-ups and create the two user accounts manually. Use only the publishable key here; never put a secret or service-role key in a `NEXT_PUBLIC_` variable. For local invitation setup, set the Supabase Auth Site URL to `http://localhost:3000/invite` and add `http://localhost:3000/**` to the allowed redirect URLs. Open <http://localhost:3000> to view the app.

## Database setup

Apply the SQL file in `supabase/migrations` to your Supabase project before opening the topic roadmap. In the Supabase Dashboard, open **SQL Editor**, create a query, paste the migration contents, and run it. The migration creates the shared topic and problem catalog, seeds 140 problems, and gives signed-in users read-only access.

## Status

Email and password sign-in, the topic roadmap, and the problem catalog are in place. Per-person progress, defences, reviews, and topic unlocking are not built yet.

## Documents

- [Design plan](dsa-tracker-design-plan/DESIGN_PLAN.md): rules, data model, phases, and remaining decisions.
- [Agent instructions](dsa-tracker-design-plan/AGENTS.md): guidance for AI coding assistants.
