const express = require('express');
const path = require('path');
const { createSession, getAllSessions, getStats } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// GET recent sessions, most recent first, optionally limited
app.get('/api/sessions', (req, res) => {
  const limit = parseInt(req.query.limit, 10) || 20;
  const sessions = getAllSessions()
    .slice()
    .sort((a, b) => new Date(b.completedAt) - new Date(a.completedAt))
    .slice(0, limit);
  res.json(sessions);
});

// GET aggregate stats: today's minutes, streak, all time totals
app.get('/api/stats', (req, res) => {
  res.json(getStats());
});

// POST log a completed session (called by the client when a timer finishes)
app.post('/api/sessions', (req, res) => {
  const { type, durationMinutes, label } = req.body;

  if (type && !['focus', 'break'].includes(type)) {
    return res.status(400).json({ error: 'type must be "focus" or "break".' });
  }
  if (durationMinutes !== undefined && (typeof durationMinutes !== 'number' || durationMinutes <= 0)) {
    return res.status(400).json({ error: 'durationMinutes must be a positive number.' });
  }

  const session = createSession({ type, durationMinutes, label });
  res.status(201).json(session);
});

app.listen(PORT, () => {
  console.log(`Focus Timer running at http://localhost:${PORT}`);
});
