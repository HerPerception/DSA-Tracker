# DSA Practice Tracker: Design Plan (v3)

## 1. Goal
A private website for two people to practise DSA in order, explain their work, review each other and stay accountable. No public sign-up.

## 2. Roadmap
- Structure: Phase > Topic > Problems, about 120–150 problems.
- Sources: mostly LeetCode, about 3 in 10 HackerRank.
- Outline: Arrays & Strings, Two Pointers, Sliding Window, HashMap & Set, Stack & Queue, Binary Search, Sorting & Searching, Linked List, Trees & BST, Recursion & Backtracking, Heaps, Graphs, Dynamic Programming, Greedy.
- Visual style: roadmap.sh-like. Boxes are topics; tap one to see its problems.
- Topics unlock in order.
- "Today's recommended topic" is the user's current topic.

## 3. Problem life cycle
| State | How it happens | Who acts next |
|---|---|---|
| Not started | Default | Me |
| Started | I tap a problem in an open topic | Me |
| Submitted | I commit my defence | Partner |
| Needs Revision | Partner asks for changes, with a reason | Me |
| Improved | I resubmit (can repeat) | Partner |
| Accepted | Partner clicks accept (comment optional) | Done |

- There is no manual "done" tick.
- "Done" (my part) means solved and defence submitted. Progress counts only **accepted** problems.
- Once accepted, a problem stays accepted.

## 4. Defences and reviews
Each defence has three answers and a separate code box:
1. Which concept does this use, and what in the problem told you so?
2. Walk through your code on a small example.
3. What are the time and space costs, and why?

- Each answer needs at least 100 characters (adjust after a week of use). The code box does not count.
- Code is pasted in. Every new entry keeps its own copy, even if only the explanation changed.
- Nothing is overwritten.
- I can see my partner's defence only after committing mine. It must not reach my browser before then.
- A new note on an accepted problem does not require review.

## 5. Unlocking and blocking
- The next topic opens when all **my** problems in the current topic are accepted.
- **Blocked:** nothing left for me to do on a topic, but the next is locked because of a pending review.
- **Intended:** because of the defence lock, a reviewer must submit their own defence before reading their partner's. This means the faster person can be at most one topic ahead. Do not "fix" this.

## 6. Streak
A day counts when I:
- submit a defence, or improve one that needs revision; or
- **only while blocked:** review my partner's pending work, re-solve an old problem without notes and add a new note, or compare approaches on a problem we both submitted.

The minimum length applies to blocked-day activities too. A later "Needs Revision" does not remove a counted day.

Days are counted in one shared time zone: Nigeria (Africa/Lagos, UTC+1). Store timestamps in UTC and convert before deciding the day.

## 7. Data model
**Stored, shared:** Topics (name, order); Problems (topic, title, difficulty, link, source).

**Stored, per person** (every row has its own ID and a server timestamp):
| Table | Holds |
|---|---|
| People | name, login |
| Started | person ID, problem ID |
| Defences | person ID, problem ID, three answers, code, counted while blocked |
| Reviews | reviewer ID, defence ID, accept/needs revision, comment (required for needs revision), counted while blocked |
| Comparisons | person ID, problem ID, text, counted while blocked |

**Worked out:** problem status, progress %, current topic, blocked, streak.

## 8. Technology
Next.js (React), Supabase (auth, database, Row Level Security), Vercel. Public sign-ups disabled in Supabase.

## 9. Build phases (proposed)
1. **MVP:** login, topic list with problems, defence, review, statuses, topic locking, progress %.
2. **Next:** streak, blocked-day activities, dashboard, compare view, filters and search.
3. **Later:** roadmap.sh-style map, charts.

## 10. Not building
Code editor, auto-checking, public sign-up, payments.

## 11. Still to prepare
The final problem list for each topic.
