# Focus Timer

A Pomodoro style focus timer with real session tracking. Not just a countdown, it remembers every session you complete, so you can see how much focused work you're actually getting done.

## Setup

```
npm install
npm start
```

Then open **http://localhost:3000**.

## What it does

- Pick Focus 25, Focus 50, or Break 5, or edit the durations in `public/app.js` if you want different lengths
- Type what you're working on before you start (optional), it shows up in your session history
- Start, pause, and resume the timer, tracked with a glowing progress ring
- A short chime plays when a session finishes (generated in the browser, no audio file needed)
- Every completed **focus** session is logged to the server and counted in your stats:
  - Sessions completed today
  - Minutes focused today
  - Current daily streak (consecutive days with at least one focus session)
  - All time session count
- Your 10 most recent sessions show up in a history list below the stats

Breaks are tracked too, but intentionally don't count toward your focus stats or streak.

## How it's built

**Backend** (`server.js`, `db.js`): a small Express API.

| Method | Route | What it does |
|---|---|---|
| GET | `/api/stats` | Today's count, today's minutes, streak, and all time total |
| GET | `/api/sessions?limit=10` | Most recent sessions, newest first |
| POST | `/api/sessions` | Logs a completed session: `{ type, durationMinutes, label }` |

Sessions are stored in `data/sessions.json`, created automatically on first run. No database to install.

**Frontend** (`public/`): plain HTML, CSS, and JavaScript, no build step. The countdown, progress ring, and chime all run client side; the server's only job is remembering what you've completed.

## Notes

- Requires Node 18 or later.
- Data lives in `data/sessions.json`. Delete it (or just the contents) to reset your history and stats.
- The streak counts a day if you completed at least one focus session that day, checking backward from today. If you miss a day, it resets to whatever you build going forward.
- This is a single user, local tool by design, no accounts, no login, just you and your sessions.
