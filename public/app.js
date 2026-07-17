// ===== State =====
let mode = 'focus';
let totalSeconds = 25 * 60;
let remainingSeconds = totalSeconds;
let intervalId = null;
let running = false;

const CIRCUMFERENCE = 2 * Math.PI * 108; // matches the SVG circle r=108

// ===== Elements =====
const timeDisplay = document.getElementById('time-display');
const sessionLabel = document.getElementById('session-label');
const ringProgress = document.getElementById('ring-progress');
const startBtn = document.getElementById('start-btn');
const resetBtn = document.getElementById('reset-btn');
const taskInput = document.getElementById('task-input');
const modeToggle = document.getElementById('mode-toggle');

ringProgress.style.strokeDasharray = CIRCUMFERENCE;

// ===== Rendering =====
function formatTime(seconds) {
  const m = Math.floor(seconds / 60).toString().padStart(2, '0');
  const s = Math.floor(seconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

function renderTime() {
  timeDisplay.textContent = formatTime(remainingSeconds);
  const progress = 1 - remainingSeconds / totalSeconds;
  ringProgress.style.strokeDashoffset = CIRCUMFERENCE * (1 - progress);
}

function renderLabel() {
  if (running) {
    sessionLabel.textContent = mode === 'focus'
      ? (taskInput.value.trim() || 'Focusing...')
      : 'On a break';
  } else {
    sessionLabel.textContent = mode === 'focus' ? 'Ready to focus' : 'Ready for a break';
  }
}

// ===== Beep (Web Audio API, no external file needed) =====
function playChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.18, 0.36].forEach((delay, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = 660 + i * 110;
      gain.gain.setValueAtTime(0.001, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(0.2, ctx.currentTime + delay + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + delay + 0.3);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + delay);
      osc.stop(ctx.currentTime + delay + 0.3);
    });
  } catch (err) {
    // Audio isn't critical to the app working, fail silently if blocked
  }
}

// ===== Timer control =====
function tick() {
  remainingSeconds -= 1;
  renderTime();
  if (remainingSeconds <= 0) {
    completeSession();
  }
}

function startTimer() {
  running = true;
  startBtn.textContent = 'Pause';
  startBtn.classList.add('running');
  renderLabel();
  intervalId = setInterval(tick, 1000);
}

function pauseTimer() {
  running = false;
  startBtn.textContent = 'Resume';
  startBtn.classList.remove('running');
  renderLabel();
  clearInterval(intervalId);
}

function resetTimer() {
  running = false;
  clearInterval(intervalId);
  remainingSeconds = totalSeconds;
  startBtn.textContent = 'Start';
  startBtn.classList.remove('running');
  renderTime();
  renderLabel();
}

async function completeSession() {
  clearInterval(intervalId);
  running = false;
  startBtn.textContent = 'Start';
  startBtn.classList.remove('running');
  remainingSeconds = 0;
  renderTime();
  playChime();

  const durationMinutes = Math.round(totalSeconds / 60);
  const label = mode === 'focus' ? (taskInput.value.trim() || null) : null;

  try {
    await fetch('/api/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: mode, durationMinutes, label })
    });
  } catch (err) {
    console.error('Could not save session', err);
  }

  sessionLabel.textContent = mode === 'focus' ? 'Nice work! Session logged.' : 'Break complete.';

  await Promise.all([loadStats(), loadHistory()]);

  // Reset for the next round
  setTimeout(() => {
    remainingSeconds = totalSeconds;
    renderTime();
    renderLabel();
  }, 2500);
}

// ===== Mode switching =====
function setMode(newMode, minutes) {
  mode = newMode;
  totalSeconds = minutes * 60;
  remainingSeconds = totalSeconds;
  running = false;
  clearInterval(intervalId);
  startBtn.textContent = 'Start';
  startBtn.classList.remove('running');

  ringProgress.classList.toggle('break-color', mode === 'break');

  document.querySelectorAll('.mode-btn').forEach(btn => {
    const isActive = btn.dataset.mode === newMode && parseInt(btn.dataset.minutes, 10) === minutes;
    btn.classList.toggle('active', isActive);
  });

  renderTime();
  renderLabel();
}

modeToggle.addEventListener('click', (e) => {
  const btn = e.target.closest('.mode-btn');
  if (!btn) return;
  setMode(btn.dataset.mode, parseInt(btn.dataset.minutes, 10));
});

startBtn.addEventListener('click', () => {
  if (remainingSeconds <= 0) return;
  running ? pauseTimer() : startTimer();
});

resetBtn.addEventListener('click', resetTimer);

// ===== Stats & history =====
async function loadStats() {
  try {
    const res = await fetch('/api/stats');
    const stats = await res.json();
    document.getElementById('stat-today-count').textContent = stats.todaysSessionCount;
    document.getElementById('stat-today-minutes').innerHTML = `${stats.todaysMinutes}<span class="stat-unit">m</span>`;
    document.getElementById('stat-streak').innerHTML = `${stats.streakDays}<span class="stat-unit">d</span>`;
    document.getElementById('stat-total').textContent = stats.totalSessionsAllTime;
  } catch (err) {
    console.error('Could not load stats', err);
  }
}

function timeAgo(isoString) {
  const diffMs = Date.now() - new Date(isoString).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

async function loadHistory() {
  const list = document.getElementById('history-list');
  try {
    const res = await fetch('/api/sessions?limit=10');
    const sessions = await res.json();

    if (sessions.length === 0) {
      list.innerHTML = '<div class="history-empty">No sessions yet. Start your first focus block above.</div>';
      return;
    }

    list.innerHTML = sessions.map(s => `
      <div class="history-row">
        <span class="history-icon ${s.type === 'break' ? 'break' : ''}"></span>
        <div class="history-info">
          <div class="history-title">${s.label ? escapeHtml(s.label) : (s.type === 'focus' ? 'Focus session' : 'Break')}</div>
          <div class="history-meta">${timeAgo(s.completedAt)}</div>
        </div>
        <div class="history-duration">${s.durationMinutes}m</div>
      </div>
    `).join('');
  } catch (err) {
    list.innerHTML = '<div class="history-empty">Could not load session history.</div>';
  }
}

function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// ===== Init =====
renderTime();
renderLabel();
loadStats();
loadHistory();
