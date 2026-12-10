import { addDays, monday, sessionSets } from './model.mjs';

// Weekly commitment: the user picks 3–7 active days per week; the remaining days are rest days
// that never break the streak. A day counts as active with one work set at the gym or any activity
// of at least 10 minutes (run, walk, sport). Paused days (illness, injury, travel) are neutral.
export const STREAK_GOALS = [3, 4, 5, 6, 7];
const MIN_CARDIO_MINUTES = 10;

export function activeDates(model) {
  const dates = new Set();
  for (const session of model.sessions) {
    const { data } = session;
    if (data.kind === 'gym' && sessionSets(model, session.id).some(set => !set.data.warmup)) dates.add(data.date);
    if (data.kind === 'cardio' && data.endedAt && data.minutes >= MIN_CARDIO_MINUTES) dates.add(data.date);
  }
  return dates;
}

function pausedOn(pauses, date, today) {
  return pauses.some(pause => date >= pause.from && date <= (pause.to ?? today));
}

export function streakState(model, today) {
  const settings = model.profile.streak;
  const goal = STREAK_GOALS.includes(settings?.goal) ? settings.goal : null;
  const pauses = Array.isArray(settings?.pauses) ? settings.pauses : [];
  const paused = pauses.some(pause => !pause.to);
  const active = activeDates(model);
  const start = monday(today);
  const week = Array.from({ length: 7 }, (_, index) => addDays(start, index));
  if (!goal) return { goal: null, paused, week: week.map(date => ({ date, state: date > today ? 'future' : active.has(date) ? 'active' : date === today ? 'today' : 'idle' })) };
  const rest = 7 - goal;
  const first = [...active].sort()[0];
  const isActive = date => active.has(date);
  const isPaused = date => pausedOn(pauses, date, today);

  // Current week: rest days are used in order; the day that exceeds the allowance breaks the streak.
  let used = 0;
  let breakDay = null;
  const days = week.map(date => {
    if (date > today) return { date, state: 'future' };
    if (isActive(date)) return { date, state: 'active' };
    if (isPaused(date)) return { date, state: 'paused' };
    if (date === today) return { date, state: 'today' };
    if (!first || date < first) return { date, state: 'idle' };
    used += 1;
    if (used > rest) { breakDay = date; return { date, state: 'missed' }; }
    return { date, state: 'rest' };
  });
  const activeThisWeek = days.filter(day => day.state === 'active').length;
  const restLeft = Math.max(0, rest - used);
  const result = { goal, rest, restLeft, activeThisWeek, paused, week: days, days: 0, weeks: 0 };
  if (!first) return result;

  const counted = (from, to) => {
    let total = 0;
    for (let date = from; date <= to; date = addDays(date, 1)) if (date >= first && (date < today || isActive(date))) total += 1;
    return total;
  };
  if (breakDay) {
    result.days = counted(addDays(breakDay, 1), today);
    return result;
  }
  result.days = counted(start, today);
  if (activeThisWeek >= goal) result.weeks += 1;

  // Earlier weeks: each one with no more inactive days than the allowance extends the streak.
  for (let from = addDays(start, -7); from >= monday(first); from = addDays(from, -7)) {
    const dates = Array.from({ length: 7 }, (_, index) => addDays(from, index)).filter(date => date >= first);
    const missed = dates.filter(date => !isActive(date) && !isPaused(date)).length;
    if (missed > rest) break;
    result.days += dates.length;
    if (dates.filter(isActive).length >= Math.min(goal, dates.filter(date => !isPaused(date)).length)) result.weeks += 1;
  }
  return result;
}
