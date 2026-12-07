export const screens = ['hoy', 'plan', 'progreso', 'historial', 'sesion'];
export const dayMs = 86_400_000;

export function dayKey(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function usageWindow(now, days) {
  if (days !== 7 && days !== 30) return null;
  const dates = Array.from({ length: days }, (_, index) => dayKey(now - (days - 1 - index) * dayMs));
  return { dates, start: dates[0], end: dates.at(-1) };
}

export function parseSample(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const entries = Object.entries(value);
  if (entries.some(([screen, seconds]) => !screens.includes(screen) || !Number.isInteger(seconds) || seconds <= 0 || seconds > 60)) return null;
  const seconds = entries.reduce((total, [, seconds]) => total + seconds, 0);
  return seconds > 0 && seconds <= 60 ? { seconds, screens: value } : null;
}

export function addSample(previous, day, account, slot, sample) {
  if (previous?.slot >= slot) return null;
  const totals = { ...previous?.screens };
  for (const [screen, seconds] of Object.entries(sample.screens)) totals[screen] = (totals[screen] ?? 0) + seconds;
  return { day, account, slot, seconds: (previous?.seconds ?? 0) + sample.seconds, screens: totals };
}

export function summarizeUsage(rows, window) {
  const days = new Map(window.dates.map(day => [day, { day, active: 0, seconds: 0 }]));
  const accounts = new Map();
  const byScreen = Object.fromEntries(screens.map(screen => [screen, 0]));
  let seconds = 0;
  for (const row of rows) {
    const day = days.get(row.day);
    if (!day) continue;
    day.active += 1;
    day.seconds += row.seconds;
    seconds += row.seconds;
    const account = accounts.get(row.account) ?? { id: row.account.slice(0, 12), activeDays: 0, seconds: 0, lastDay: '' };
    account.activeDays += 1;
    account.seconds += row.seconds;
    if (row.day > account.lastDay) account.lastDay = row.day;
    accounts.set(row.account, account);
    for (const screen of screens) byScreen[screen] += row.screens[screen] ?? 0;
  }
  const users = [...accounts.values()].sort((a, b) => b.seconds - a.seconds || a.id.localeCompare(b.id));
  return { active: accounts.size, seconds, days: [...days.values()], byScreen, users: users.slice(0, 200) };
}
