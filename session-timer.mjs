// Session stopwatch and rest countdown. The start time lives in the synced session;
// pauses and the rest countdown are kept on this device, so no new server fields are needed.
const PAUSE_KEY = 'serie-timer-';
const REST_KEY = 'serie-rest';
export const REST_SECONDS = 90;
export const IDLE_MINUTES = 45;

function read(key) {
  try { return JSON.parse(localStorage.getItem(key)) ?? null; } catch { return null; }
}

function write(key, value) {
  try { value == null ? localStorage.removeItem(key) : localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage unavailable */ }
}

export function pauseState(sessionId) {
  const state = read(PAUSE_KEY + sessionId);
  return { pausedAt: Number(state?.pausedAt) || null, pausedMs: Math.max(0, Number(state?.pausedMs) || 0) };
}

export function activeMs(session, now = Date.now()) {
  const { pausedAt, pausedMs } = pauseState(session.id);
  const end = pausedAt ?? now;
  return Math.max(0, end - session.data.startedAt - pausedMs);
}

export function togglePause(sessionId, now = Date.now()) {
  const { pausedAt, pausedMs } = pauseState(sessionId);
  write(PAUSE_KEY + sessionId, pausedAt ? { pausedAt: null, pausedMs: pausedMs + now - pausedAt } : { pausedAt: now, pausedMs });
  return !pausedAt;
}

export function clearTimer(sessionId) {
  write(PAUSE_KEY + sessionId, null);
  if (read(REST_KEY)?.sessionId === sessionId) write(REST_KEY, null);
}

// Minutes proposed when finishing. A session left open long after its last set ends five minutes after that set.
export function finishMinutes(session, lastSetAt, now = Date.now()) {
  const idle = lastSetAt && now - lastSetAt > IDLE_MINUTES * 60000;
  const ms = idle ? Math.min(activeMs(session, now), lastSetAt + 5 * 60000 - session.data.startedAt - pauseState(session.id).pausedMs) : activeMs(session, now);
  return Math.max(1, Math.min(600, Math.round(ms / 60000)));
}

export function idleMinutes(session, lastSetAt, now = Date.now()) {
  if (pauseState(session.id).pausedAt) return 0;
  const since = Math.round((now - (lastSetAt || session.data.startedAt)) / 60000);
  return since >= IDLE_MINUTES ? since : 0;
}

export function clock(ms) {
  const total = Math.floor(ms / 1000);
  const hours = Math.floor(total / 3600);
  const minutes = String(Math.floor(total / 60) % 60).padStart(2, '0');
  const seconds = String(total % 60).padStart(2, '0');
  return hours ? `${hours}:${minutes}:${seconds}` : `${minutes}:${seconds}`;
}

export function startRest(sessionId, seconds = REST_SECONDS, now = Date.now()) {
  write(REST_KEY, { sessionId, until: now + seconds * 1000 });
}

export function addRest(seconds, now = Date.now()) {
  const rest = read(REST_KEY);
  if (rest) write(REST_KEY, { ...rest, until: Math.max(rest.until, now) + seconds * 1000 });
}

export function stopRest() { write(REST_KEY, null); }

export function restLeft(sessionId, now = Date.now()) {
  const rest = read(REST_KEY);
  if (!rest || rest.sessionId !== sessionId) return null;
  return Math.ceil((rest.until - now) / 1000);
}

export function buzz(pattern) {
  try { navigator.vibrate?.(pattern); } catch { /* not supported */ }
}

// Keeps the screen on while a session is open on the Session page.
let lock = null;
export async function keepAwake(on) {
  try {
    if (on && !lock && 'wakeLock' in navigator && document.visibilityState === 'visible') {
      lock = await navigator.wakeLock.request('screen');
      lock.addEventListener('release', () => { lock = null; });
    } else if (!on && lock) {
      await lock.release();
      lock = null;
    }
  } catch { lock = null; }
}
