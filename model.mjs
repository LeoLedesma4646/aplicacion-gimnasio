import { ATHLETIC, CARDIO, EQUIPMENT, EXERCISES, GOALS, MUSCLES } from './catalog.mjs';
import { currentLocale } from './i18n.mjs';

export const DEFAULT_PROFILE = {
  goal: 'muscle', days: [0, 2, 4], minutes: 55, units: 'kg', adapt: true,
  equipment: Object.keys(EQUIPMENT), priorities: [], cardio: 'run', athletic: 'strength', overrides: null, onboarding: null,
};

export const DAY_NAMES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function fromDate(key) { return new Date(`${key}T12:00:00`); }

export function addDays(key, days) {
  const date = fromDate(key);
  date.setDate(date.getDate() + days);
  return dateKey(date);
}

export function dayIndex(key) { return (fromDate(key).getDay() + 6) % 7; }

export function monday(key) { return addDays(key, -dayIndex(key)); }

export function formatDate(key, options = { weekday: 'long', day: 'numeric', month: 'long' }) {
  return new Intl.DateTimeFormat(currentLocale(), options).format(fromDate(key));
}

export function kg(value, units) { return units === 'lb' ? Math.round(value / 2.2046226218 * 10000) / 10000 : value; }

export function displayWeight(value, units) {
  const factor = units === 'lb' ? 2.2046226218 : 1;
  return Math.round(value * factor * 100) / 100;
}

function latestFirst(a, b) { return (b.data.startedAt || 0) - (a.data.startedAt || 0); }

export function readModel(records) {
  const list = Object.values(records).filter(record => !record.data.deleted);
  return {
    profile: { ...DEFAULT_PROFILE, ...records.profile?.data },
    sessions: list.filter(record => record.type === 'session').sort(latestFirst),
    series: list.filter(record => record.type === 'set').sort((a, b) => a.data.at - b.data.at),
    routines: list.filter(record => record.type === 'routine').sort((a, b) => b.updatedAt - a.updatedAt),
    overrides: Object.fromEntries(list.filter(record => record.type === 'plan').map(record => [record.data.date, record.data])),
    recovery: Object.fromEntries(list.filter(record => record.type === 'recovery').map(record => [record.data.date, record.data])),
    measurements: list.filter(record => record.type === 'measurement').sort((a, b) => a.data.date.localeCompare(b.data.date)),
  };
}

export function activeSession(model) { return model.sessions.find(session => !session.data.endedAt); }

export function sessionSets(model, id) { return model.series.filter(set => set.data.sessionId === id); }

export function quickExercises(model) {
  return [...new Set([
    ...model.series.slice().reverse().map(record => record.data.exerciseId),
    ...model.routines.flatMap(record => record.data.entries.map(entry => entry.exerciseId)),
  ])].filter(id => Object.hasOwn(EXERCISES, id));
}

export function attendance(model) {
  const completedGymSessions = new Set(model.series.map(set => set.data.sessionId));
  return new Set(model.sessions.filter(({ id, data }) => (
    data.kind === 'gym' && completedGymSessions.has(id)
    || data.kind === 'cardio' && data.inGym && data.endedAt && data.minutes > 0
  )).map(({ data }) => data.date));
}

function recentMedian(items, start, oldest, amount) {
  const completeWeeks = Array.from({ length: 4 }, (_, index) => addDays(start, -7 * (index + 1)))
    .filter(week => oldest && week >= monday(oldest));
  const counts = completeWeeks.map(week => items.filter(item => item.date >= week && item.date < addDays(week, 7))
    .reduce((sum, item) => sum + amount(item), 0))
    .sort((a, b) => a - b);
  if (counts.length < 2) return null;
  const midpoint = Math.floor(counts.length / 2);
  return counts.length % 2 ? counts[midpoint] : (counts[midpoint - 1] + counts[midpoint]) / 2;
}

export function weeklyStats(model, today) {
  const visited = attendance(model);
  const start = monday(today);
  const current = [...visited].filter(date => date >= start && date < addDays(start, 7));
  const days = [...visited].sort();
  const avg = recentMedian(days.map(date => ({ date })), start, days[0], () => 1);
  const habitual = avg === null ? null : Math.round(avg);
  return { visited, current, habitual, desired: model.profile.days.length };
}

export function exertionLoad(activity) {
  return activity.effort > 0 && activity.minutes > 0 ? activity.minutes * activity.effort : null;
}

function completedActivities(model) {
  const gymWithSets = new Set(model.series.map(record => record.data.sessionId));
  return model.sessions.filter(({ id, data }) => data.endedAt && data.minutes > 0
    && (data.kind === 'cardio' || gymWithSets.has(id))).map(({ data }) => data);
}

export function activityStats(model, today) {
  const currentWeek = monday(today);
  const completed = completedActivities(model);
  const runs = completed.filter(item => item.kind === 'cardio' && item.mode === 'run');
  const firstRun = runs.map(item => item.date).sort()[0];
  const habitualRuns = recentMedian(runs, currentWeek, firstRun, () => 1);
  const knownDistance = runs.filter(item => item.distance > 0);
  const habitualKm = recentMedian(knownDistance, currentWeek, knownDistance.map(item => item.date).sort()[0], item => item.distance);
  const week = completed.filter(item => item.date >= currentWeek && item.date <= today);
  const runsThisWeek = week.filter(item => item.mode === 'run');
  const measured = week.filter(item => exertionLoad(item) !== null);
  return {
    runs: runsThisWeek.length,
    km: runsThisWeek.reduce((sum, item) => sum + (item.distance || 0), 0),
    sports: week.filter(item => item.kind === 'cardio' && !['run', 'walk'].includes(item.mode)).length,
    minutes: week.reduce((sum, item) => sum + item.minutes, 0),
    points: measured.reduce((sum, item) => sum + exertionLoad(item), 0),
    effortCount: measured.length,
    habitualRuns: habitualRuns === null ? null : Math.round(habitualRuns),
    habitualKm,
    expectedRuns: habitualRuns === null ? model.profile.onboarding?.runs ?? null : Math.round(habitualRuns),
    expectedKm: habitualKm ?? (model.profile.onboarding?.runs ?? 0) * (model.profile.onboarding?.runKm ?? 0),
  };
}

export function readiness(model, date) {
  const check = model.recovery?.[date];
  const hardSessions = completedActivities(model).filter(data => data.date >= addDays(date, -1)
    && data.date <= date && data.effort >= 8 && data.minutes >= 25).length;
  const factors = [
    check?.sleep === 'below' ? 'Dormiste menos de lo habitual' : '',
    check?.food === 'below' ? 'Comiste menos de lo habitual' : '',
    hardSessions >= 1 ? 'Registraste una actividad exigente recientemente' : '',
  ].filter(Boolean);
  if (check?.energy && check.energy <= 2) factors.unshift('Reportaste poca energía');
  if (check?.soreness === 2) factors.unshift('Reportaste cansancio muscular marcado');
  const light = Boolean(check?.energy && check.energy <= 2 || check?.soreness === 2 || hardSessions >= 2 || factors.length >= 2);
  return { light, checked: Boolean(check), factors, hardSessions };
}

export function settings(exercise, profile) {
  const goal = GOALS[profile.goal];
  const [min, max] = exercise.pattern === 'accessory' && profile.goal === 'athletic' ? [8, 12] : goal.ranges;
  return { min, max, step: exercise.step, sets: goal.sets };
}

export function exerciseHistory(model, exerciseId, exclude = '') {
  const bySession = new Map();
  for (const set of model.series) {
    if (set.data.exerciseId !== exerciseId || set.data.sessionId === exclude || set.data.warmup) continue;
    const entry = bySession.get(set.data.sessionId) ?? [];
    entry.push(set.data);
    bySession.set(set.data.sessionId, entry);
  }
  return model.sessions.filter(({ id }) => bySession.has(id)).map(session => ({ session, sets: bySession.get(session.id) }));
}

export function progression(model, exercise, target, exclude = '') {
  const history = exerciseHistory(model, exercise.id, exclude);
  if (!history.length) return { kind: 'new', weight: null, reps: target.min, label: 'Carga de referencia', reason: 'Registra tu primera serie de trabajo para crear una referencia.' };
  const latest = history[0].sets;
  const previous = history[1]?.sets;
  const last = latest.at(-1);
  const weight = last.weight;
  const samePattern = sets => sets?.length === target.sets && sets.every(set => Math.abs(set.weight - weight) < 0.005);
  const reachedTop = sets => samePattern(sets) && sets.every(set => set.reps >= target.max) && sets.at(-1).rir >= 2;
  const below = sets => samePattern(sets) && sets.some(set => set.reps < target.min);
  if (target.step > 0 && reachedTop(latest) && reachedTop(previous)) {
    return { kind: 'load', weight: weight + target.step, reps: target.min, label: 'Prueba un poco más de peso', reason: 'Completaste el máximo del rango con margen en dos sesiones comparables.' };
  }
  if (target.step > 0 && weight >= target.step && below(latest) && below(previous)) {
    return { kind: 'reduce', weight: weight - target.step, reps: target.min, label: 'Ajusta la carga', reason: 'Quedaste por debajo del mínimo en dos sesiones comparables.' };
  }
  const next = latest.find(set => set.reps < target.max && set.reps >= target.min);
  if (last.rir >= 2 && next && samePattern(latest)) {
    return { kind: 'reps', weight, reps: next.reps + 1, label: 'Busca una repetición más', reason: 'Usa la misma carga y suma una repetición en una serie si mantienes la técnica.' };
  }
  const reason = last.rir === null ? 'Puedes marcar las repeticiones en reserva para orientar la próxima progresión.'
    : 'Repite la carga y vuelve a evaluar con la siguiente sesión comparable.';
  return { kind: 'hold', weight, reps: last.reps, label: 'Mantén la carga', reason };
}

export function muscleWork(model, start, end = start) {
  const sessions = new Set(model.sessions.filter(({ data }) => data.date >= start && data.date <= end).map(({ id }) => id));
  const muscles = {};
  const add = (muscle, set, direct) => {
    const item = muscles[muscle] ??= { direct: 0, secondary: 0, exercises: {} };
    item[direct ? 'direct' : 'secondary']++;
    const exercise = item.exercises[set.exerciseId] ??= { direct: 0, secondary: 0 };
    exercise[direct ? 'direct' : 'secondary']++;
  };
  for (const { data } of model.series) {
    const exercise = EXERCISES[data.exerciseId];
    if (!exercise || data.warmup || !sessions.has(data.sessionId)) continue;
    exercise.primary.forEach(muscle => add(muscle, data, true));
    exercise.secondary.forEach(muscle => add(muscle, data, false));
  }
  return muscles;
}

function plannedExercises(profile, weeklyWork, recentWork, light) {
  const goal = GOALS[profile.goal];
  const limit = Math.max(2, Math.min(light ? 3 : 5, Math.floor(profile.minutes / (goal.sets === 2 ? 9 : 11))));
  const remaining = Object.values(EXERCISES).filter(exercise => !exercise.manualOnly && profile.equipment.includes(exercise.equipment));
  const selected = [];
  const work = { ...weeklyWork };
  function score(exercise) {
    let value = exercise.primary.reduce((total, muscle) => {
      const desired = profile.priorities.includes(muscle) ? 13 : 9;
      const loads = work[muscle] ?? {};
      return total + Math.max(0, desired - (loads.direct ?? 0) - (loads.secondary ?? 0) * 0.35)
        - (recentWork[muscle]?.direct ?? 0) * 0.8;
    }, 0) / exercise.primary.length;
    if (['push', 'pull', 'squat', 'hinge'].includes(exercise.pattern)) value += 2;
    if (profile.goal === 'athletic' && exercise.pattern === 'core') value += 2;
    if (profile.goal === 'athletic' && profile.athletic !== 'conditioning' && ['squat', 'hinge'].includes(exercise.pattern)) value += 2;
    value -= selected.filter(other => other.pattern === exercise.pattern).length * 5;
    value -= selected.filter(other => other.primary.some(muscle => exercise.primary.includes(muscle))).length * 5;
    return value;
  }
  while (selected.length < limit && remaining.length) {
    remaining.sort((a, b) => score(b) - score(a));
    const exercise = remaining.shift();
    selected.push(exercise);
    for (const muscle of exercise.primary) {
      work[muscle] = { ...work[muscle], direct: (work[muscle]?.direct ?? 0) + goal.sets };
    }
  }
  return selected.map(exercise => exercise.id);
}

export function suggestSession(model, date, work, position = 0, runBudget = null, useReadiness = false) {
  const goal = GOALS[model.profile.goal];
  const recent = muscleWork(model, addDays(date, -2), addDays(date, -1));
  const recovery = useReadiness ? readiness(model, date) : { light: false, factors: [] };
  const exerciseIds = plannedExercises(model.profile, work, recent, recovery.light);
  const primary = [...new Set(exerciseIds.flatMap(id => EXERCISES[id].primary))];
  const priority = primary.filter(muscle => model.profile.priorities.includes(muscle));
  const focus = (priority.length ? priority : primary).slice(0, 2).map(id => MUSCLES[id]);
  const preferred = model.profile.cardio;
  const canRun = preferred !== 'run' || runBudget === null || runBudget > 0;
  const minutes = goal.cardio || (preferred === 'run' && runBudget > 0 ? 15 : 0);
  const cardio = !recovery.light && minutes && canRun && (position % 2 === 0 || model.profile.goal === 'hybrid')
    ? { mode: preferred, minutes } : null;
  const title = focus.length ? focus.join(' y ') : 'Entrenamiento de fuerza';
  const reason = recovery.light ? `${recovery.factors[0]}. El plan propone menos series para esta sesión.`
    : priority.length ? 'El plan da espacio a tus grupos prioritarios.' : 'El plan reparte los grupos según tus series registradas y los días disponibles.';
  return { date, title, reason, exerciseIds, cardio, rest: false, light: recovery.light };
}

export function planSettings(exercise, profile, plan) {
  const normal = settings(exercise, profile);
  return plan?.light ? { ...normal, sets: Math.min(2, normal.sets) } : normal;
}

export function buildPlan(model, today = dateKey()) {
  const stats = weeklyStats(model, today);
  const activity = activityStats(model, today);
  const first = monday(today);
  const plan = [];
  for (let weekIndex = 0; weekIndex < 2; weekIndex++) {
    const start = addDays(first, 7 * weekIndex);
    const end = addDays(start, 6);
    const { available, target } = gymCadence(model.profile, stats, start);
    const visits = [...stats.visited].filter(date => date >= start && date <= end);
    const work = muscleWork(model, start, end);
    let runBudget = activity.expectedRuns === null ? null : Math.max(0, activity.expectedRuns - (weekIndex === 0 ? activity.runs : 0));
    if (weekIndex === 0 && activity.expectedKm > 0 && activity.km >= activity.expectedKm) runBudget = 0;
    const dates = Array.from({ length: 7 }, (_, index) => addDays(start, index));
    const custom = dates.filter(date => date >= today && !stats.visited.has(date) && model.overrides[date] && !model.overrides[date].rest);
    const remaining = Math.max(0, target - visits.length - custom.length);
    const open = dates.filter(date => date >= today && !stats.visited.has(date) && !model.overrides[date]);
    const regular = open.filter(date => available.includes(dayIndex(date)));
    const regularSet = new Set(regular.slice(0, remaining));
    for (const date of dates) {
      const saved = model.overrides[date];
      if (stats.visited.has(date)) {
        plan.push({ date, status: 'done', title: 'Entrenamiento registrado' });
        continue;
      }
      if (date < today) {
        plan.push({ date, status: 'past', title: 'Sin visita registrada' });
        continue;
      }
      if (saved?.rest || !saved && !regularSet.has(date)) {
        plan.push({ date, status: 'rest', title: 'Descanso' });
        continue;
      }
      const scheduledBefore = plan.filter(day => day.date >= start && day.date < date && (day.status === 'done' || day.status === 'scheduled')).length;
      const session = saved ? { ...saved, cardio: saved.cardio ?? null, reason: 'Sesión ajustada por ti.' }
        : suggestSession(model, date, work, scheduledBefore, runBudget, date === today);
      plan.push({ ...session, status: 'scheduled' });
      if (runBudget !== null && session.cardio?.mode === 'run') runBudget = Math.max(0, runBudget - 1);
      for (const id of session.exerciseIds) {
        const exercise = EXERCISES[id];
        for (const muscle of exercise.primary) work[muscle] = { ...work[muscle], direct: (work[muscle]?.direct ?? 0) + planSettings(exercise, model.profile, session).sets };
      }
    }
  }
  return { plan, stats, activity };
}

function gymCadence(profile, stats, start) {
  const explicit = profile.overrides?.start === start;
  const available = (explicit ? profile.overrides.days : profile.days).slice().sort((a, b) => a - b);
  const target = !explicit && profile.adapt && stats.habitual !== null
    ? Math.max(1, Math.min(available.length, stats.habitual)) : available.length;
  return { available, target };
}

export function progressPeriods(model, stats, today) {
  const week = monday(today);
  const month = `${today.slice(0, 7)}-01`;
  const nextMonth = dateKey(new Date(Number(today.slice(0, 4)), Number(today.slice(5, 7)), 1, 12));
  const actual = (start, end) => [...stats.visited].filter(date => date >= start && date < end && date <= today).length;
  const referenceDates = start => {
    const dates = Array.from({ length: 7 }, (_, index) => addDays(start, index));
    const { available, target } = gymCadence(model.profile, stats, start);
    const edits = dates.filter(date => model.overrides[date] && !model.overrides[date].rest);
    const regular = available.map(day => dates[day]).filter(date => !model.overrides[date]);
    return [...edits, ...regular.slice(0, Math.max(0, target - edits.length))];
  };
  const monthly = [];
  for (let start = monday(month); start < nextMonth; start = addDays(start, 7)) monthly.push(...referenceDates(start));
  return {
    week: { done: actual(week, addDays(week, 7)), target: referenceDates(week).length },
    month: { done: actual(month, nextMonth), target: monthly.filter(date => date >= month && date < nextMonth).length },
  };
}

export function cardioLabel(mode) { return CARDIO[mode] ?? CARDIO.other; }

export function athleticLabel(focus) { return ATHLETIC[focus] ?? ATHLETIC.strength; }
