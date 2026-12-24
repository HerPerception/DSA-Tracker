# AGENTS.md

## Project
A private DSA practice tracker for exactly two users. Read `DESIGN_PLAN.md` before doing anything.

## How to work
This is an agentic build. You may write complete, working code, run commands and edit files. You must explain everything you do. The owner is learning and should be able to defend every part.

1. **Plan first.** Say what you will build, which files you will touch and why. Wait for approval.
2. **Work in small steps.** One feature or fix at a time.
3. **Test it.** Run the checks. Never claim something works if you have not run it.
4. **Explain it** using the report below, then stop before the next step.

## Report after each step
- **What changed:** every file created, edited or deleted, and every command run.
- **How it works:** walk through the code in plain language, defining new terms.
- **Why:** the choice made and at least one alternative you rejected.
- **How to check:** steps the owner can follow to see it working.
- **Risks:** anything untested, assumed or unfinished.

## Ask before
- Adding a dependency.
- Changing the database schema, security policies or a rule in `DESIGN_PLAN.md`.
- Deleting files or data, or deploying.

## Rules that must hold
- No public sign-up.
- A partner's defence is never sent to the browser before the user's own is committed. Enforce this in the database (Row Level Security), not only in the interface.
- Users cannot write as each other or accept their own defence.
- Defences, reviews and notes are never overwritten.
- Accepted problems stay accepted.
- Timestamps come from the server, stored in UTC. Days are counted in Africa/Lagos time.
- Every "Needs Revision" review has a reason.
- Never commit secrets or keys. The Supabase service role key must never reach the browser.

## Scope
Stack: Next.js, Supabase, Vercel. No code editor, auto-checking or payments.

## When something is undecided
If `DESIGN_PLAN.md` does not answer a question, ask the owner. Do not assume.