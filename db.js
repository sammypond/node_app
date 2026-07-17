const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'data', 'sessions.json');

function ensureDb() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify({ sessions: [], nextId: 1 }, null, 2));
  }
}

function readDb() {
  ensureDb();
  return JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
}

function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

// Records a completed focus or break session
function createSession({ type, durationMinutes, label }) {
  const db = readDb();
  const session = {
    id: db.nextId,
    type: type || 'focus',
    durationMinutes: durationMinutes || 25,
    label: label || null,
    completedAt: new Date().toISOString()
  };
  db.sessions.push(session);
  db.nextId += 1;
  writeDb(db);
  return session;
}

function getAllSessions() {
  return readDb().sessions;
}

function dateKey(isoString) {
  return isoString.slice(0, 10); // YYYY-MM-DD, in UTC
}

function getStats() {
  const sessions = getAllSessions().filter(s => s.type === 'focus');
  const today = dateKey(new Date().toISOString());

  const todaysSessions = sessions.filter(s => dateKey(s.completedAt) === today);
  const todaysMinutes = todaysSessions.reduce((sum, s) => sum + s.durationMinutes, 0);

  // Build a set of distinct days that have at least one focus session, to compute a streak
  const daysWithSessions = new Set(sessions.map(s => dateKey(s.completedAt)));

  let streak = 0;
  let cursor = new Date();
  // Count backward from today (or yesterday, if today has none yet) while consecutive days have sessions
  if (!daysWithSessions.has(today)) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  while (daysWithSessions.has(dateKey(cursor.toISOString()))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  const totalMinutesAllTime = sessions.reduce((sum, s) => sum + s.durationMinutes, 0);

  return {
    todaysSessionCount: todaysSessions.length,
    todaysMinutes,
    streakDays: streak,
    totalSessionsAllTime: sessions.length,
    totalMinutesAllTime
  };
}

module.exports = { createSession, getAllSessions, getStats };
