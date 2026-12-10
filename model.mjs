import { ATHLETIC, CARDIO, EQUIPMENT, EXERCISES, GOALS, MUSCLES } from './catalog.mjs';
import { currentLocale } from './i18n.mjs';

export const DEFAULT_PROFILE = {
  goal: 'muscle', days: [0, 2, 4], minutes: 55, units: 'kg', adapt: true,
  equipment: Object.keys(EQUIPMENT), priorities: [], cardio: 'run', athletic: 'strength', overrides: null, onboarding: null,
};

export const DAY_NAMES = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
export const FULL_BODY_DAYS = [0, 2, 4];
// Current title first, then earlier titles that past sessions and routines still carry.
const namedFullBody = {
  0: ['Full body 1 · pecho, espalda y glúteos', 'Lunes · empuje y tirón', 'Full body · Lunes'],
  2: ['Full body 2 · espalda, femorales y pantorrillas', 'Miércoles · espalda, femoral y pantorrilla', 'Full body · Miércoles'],
  4: ['Full body 3 · hombros, brazos y cadera', 'Viernes · fuerza unilateral y torso', 'Full body · Viernes'],
};

export function routineDay(title) {
  return FULL_BODY_DAYS.find(day => namedFullBody[day].includes(title)) ?? -1;
}

export function fullBodyRoutines(model) {
  return FULL_BODY_DAYS.map(day => namedFullBody[day].map(name => model.routines.find(item => item.data.title === name))
    .find(Boolean)).filter(Boolean);
}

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
  const sessions = list.filter(record => record.type === 'session').sort(latestFirst);
  const activeIds = new Set(sessions.map(record => record.id));
  return {
    profile: { ...DEFAULT_PROFILE, ...records.profile?.data },
    sessions,
    series: list.filter(record => record.type === 'set' && activeIds.has(record.data.sessionId)).sort((a, b) => a.data.at - b.data.at),
    routines: list.filter(record => record.type === 'routine').sort((a, b) => b.updatedAt - a.updatedAt),
    overrides: Object.fromEntries(list.filter(record => record.type === 'plan').map(record => [record.data.date, record.data])),
    recovery: Object.fromEntries(list.filter(record => record.type === 'recovery').map(record => [record.data.date, record.data])),
    measurements: list.filter(record => record.type === 'measurement').sort((a, b) => a.data.date.localeCompare(b.data.date)),
  };
}

export function activeSession(model) { return model.sessions.find(session => !session.data.endedAt); }

export function sessionSets(model, id) { return model.series.filter(set => set.data.sessionId === id); }

export function quickExercises(model) {
  return [...new Set(model.profile.setup?.frequent ?? [
    ...model.series.slice().reverse().map(record => record.data.exerciseId),
    ...model.routines.flatMap(record => record.data.entries.map(entry => entry.exerciseId)),
  ])].filter(id => Object.hasOwn(EXERCISES, id));
}

function setGoal(entry) {
  const sets = entry.target?.sets;
  return Number.isInteger(sets) && sets > 0 ? sets : null;
}

export function sessionCompletion(model, session) {
  const series = sessionSets(model, session.id);
  const entries = session.data.entries.map(entry => {
    const sets = series.filter(record => record.data.entryId === entry.id);
    const done = sets.filter(record => !record.data.warmup).length;
    return { ...entry, sets, done, target: setGoal(entry) };
  });
  const planned = entries.filter(entry => entry.target !== null);
  const target = planned.reduce((total, entry) => total + entry.target, 0);
  const completed = planned.reduce((total, entry) => total + Math.min(entry.done, entry.target), 0);
  return { entries, target, completed, percent: target ? Math.round(completed * 100 / target) : null };
}

export function weeklyRoutineCompletion(model, today, start = monday(today)) {
  const end = addDays(start, 6);
  const week = model.sessions.filter(({ data }) => data.kind === 'gym' && data.date >= start && data.date <= end && data.date <= today);
  return fullBodyRoutines(model).map(routine => {
    const { title, entries } = routine.data;
    const day = routineDay(title);
    const sessions = week.filter(item => routineDay(item.data.title) === day);
    const expected = new Map(entries.filter(entry => Object.hasOwn(EXERCISES, entry.exerciseId))
      .map(entry => [entry.exerciseId, setGoal(entry) ?? settings(EXERCISES[entry.exerciseId], model.profile).sets]));
    const assigned = sessions.find(item => item.data.title === title);
    for (const entry of assigned?.data.entries ?? []) {
      const goal = setGoal(entry);
      if (expected.has(entry.exerciseId) && goal) expected.set(entry.exerciseId, goal);
    }
    const finished = new Map();
    for (const session of sessions) {
      for (const entry of sessionCompletion(model, session).entries) {
        if (expected.has(entry.exerciseId)) finished.set(entry.exerciseId, (finished.get(entry.exerciseId) ?? 0) + entry.done);
      }
    }
    let total = 0;
    let done = 0;
    for (const [exerciseId, goal] of expected) {
      total += goal;
      done += Math.min(goal, finished.get(exerciseId) ?? 0);
    }
    return { title, done, total, percent: total ? Math.floor(100 * done / total) : 0 };
  });
}

export function latestWeightReference(model, exerciseId, through) {
  return model.routines.flatMap(routine => routine.data.entries)
    .filter(entry => entry.exerciseId === exerciseId)
    .map(entry => entry.target?.reference)
    .filter(reference => reference?.date <= through)
    .sort((a, b) => b.date.localeCompare(a.date))[0];
}

export function exerciseTrends(model) {
  const sessions = new Map(model.sessions.map(session => [session.id, session]));
  const recorded = new Map();
  for (const { data } of model.series) {
    const session = sessions.get(data.sessionId);
    if (session?.data.kind !== 'gym' || data.warmup || !Object.hasOwn(EXERCISES, data.exerciseId)) continue;
    const item = recorded.get(data.exerciseId) ?? { id: data.exerciseId, days: new Map(), sessions: new Set() };
    recorded.set(data.exerciseId, item);
    item.sessions.add(session.id);
    const date = session.data.date;
    const prior = item.days.get(date);
    if (!prior || data.weight > prior.weight || data.weight === prior.weight && data.reps > prior.reps) {
      item.days.set(date, { date, weight: data.weight, reps: data.reps });
    }
  }
  const trends = [...recorded.values()].sort((a, b) => b.sessions.size - a.sessions.size || b.days.size - a.days.size)
    .map(item => ({ id: item.id, count: item.sessions.size, points: [...item.days.values()].sort((a, b) => a.date.localeCompare(b.date)) }));
  return trends.concat(quickExercises(model).filter(id => !recorded.has(id)).map(id => ({ id, count: 0, points: [] })));
}

export function attendance(model) {
  const completedGymSessions = new Set(model.series.map(set => set.data.sessionId));
  return new Set(model.sessions.filter(({ id, data }) => (
    data.kind === 'gym' && completedGymSessions.has(id)
    || data.kind === 'cardio' && data.inGym && data.endedAt && data.minutes > 0
  )).map(({ data }) => data.date));
}

export function activityCalendar(model, today, offset = 0) {
  const month = fromDate(today);
  month.setDate(1);
  month.setMonth(month.getMonth() + offset);
  const start = dateKey(month);
  month.setMonth(month.getMonth() + 1);
  const length = fromDate(addDays(dateKey(month), -1)).getDate();
  const gym = attendance(model);
  const running = new Set(model.sessions.filter(({ data }) => data.kind === 'cardio' && data.mode === 'run' && data.endedAt).map(item => item.data.date));
  const days = Array.from({ length }, (_, index) => {
    const date = addDays(start, index);
    return { date, day: index + 1, gym: date <= today && gym.has(date), run: date <= today && running.has(date) };
  });
  return { start, leading: dayIndex(start), days };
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
  const [min, max] = exercise.timed ? [30, 60] : exercise.pattern === 'accessory' && profile.goal === 'athletic' ? [8, 12] : goal.ranges;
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
  return model.sessions.filter(({ id, data }) => data.kind === 'gym' && bySession.has(id))
    .sort((a, b) => b.data.date.localeCompare(a.data.date) || latestFirst(a, b))
    .map(session => ({ session, sets: bySession.get(session.id) }));
}

export function previousExerciseSessions(model, exerciseId, current, date) {
  const through = current?.data.date ?? date;
  return exerciseHistory(model, exerciseId, current?.id).filter(({ session }) => session.data.date < through
    || session.data.date === through && (!current || session.data.startedAt < current.data.startedAt));
}

export function seriesReference(history, position) {
  const latest = history[0];
  const match = history.find(item => item.sets[position - 1]);
  return { latest, match, set: match?.sets[position - 1] };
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
  const focus = (priority.length ? priority : primary).slice(0, 2);
  const preferred = model.profile.cardio;
  const canRun = preferred !== 'run' || runBudget === null || runBudget > 0;
  const minutes = goal.cardio || (preferred === 'run' && runBudget > 0 ? 15 : 0);
  const cardio = !recovery.light && minutes && canRun && (position % 2 === 0 || model.profile.goal === 'hybrid')
    ? { mode: preferred, minutes } : null;
  const title = focus.length ? focus.map(id => MUSCLES[id]).join(' y ') : 'Entrenamiento de fuerza';
  const reason = recovery.light ? '{factor}. El plan propone menos series para esta sesión.'
    : priority.length ? 'El plan da espacio a tus grupos prioritarios.' : 'El plan reparte los grupos según tus series registradas y los días disponibles.';
  return { date, title, reason, focus, factor: recovery.factors[0], exerciseIds, cardio, rest: false, light: recovery.light };
}

export function planSettings(exercise, profile, plan) {
  const routineTarget = plan?.routineTargets?.[exercise.id];
  if (routineTarget) return routineTarget;
  const normal = settings(exercise, profile);
  return plan?.light ? { ...normal, sets: Math.min(2, normal.sets) } : normal;
}

export function buildPlan(model, today = dateKey()) {
  const stats = weeklyStats(model, today);
  const activity = activityStats(model, today);
  const first = monday(today);
  const plan = [];
  const routines = fullBodyRoutines(model);
  const byDay = new Map(routines.map(item => [routineDay(item.data.title), item]));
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
    const open = dates.filter(date => date >= today && !stats.visited.has(date) && !model.overrides[date]);
    const fixed = new Set(open.filter(date => available.includes(dayIndex(date)) && byDay.has(dayIndex(date))));
    const remaining = Math.max(0, target - visits.length - custom.length - fixed.size);
    const regular = open.filter(date => !fixed.has(date) && available.includes(dayIndex(date)));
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
      const routine = saved ? model.routines.find(item => routineDay(saved.title) >= 0 && item.data.title === saved.title)
        : fixed.has(date) ? byDay.get(dayIndex(date)) : null;
      if (saved?.rest || !saved && !routine && !regularSet.has(date)) {
        plan.push({ date, status: 'rest', title: 'Descanso' });
        continue;
      }
      const scheduledBefore = plan.filter(day => day.date >= start && day.date < date && (day.status === 'done' || day.status === 'scheduled')).length;
      const session = saved ? { ...saved, cardio: saved.cardio ?? null, reason: 'Sesión ajustada por ti.', custom: true }
        : routine ? { date, title: routine.data.title, reason: 'Tu rutina guardada.', custom: true,
          exerciseIds: routine.data.entries.map(entry => entry.exerciseId), cardio: null, rest: false }
          : suggestSession(model, date, work, scheduledBefore, runBudget, date === today);
      if (routine) {
        session.routineId = routine.id;
        session.routineTargets = Object.fromEntries(routine.data.entries.map(entry => [entry.exerciseId, entry.target]));
      }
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
  const referenceDates = start => {
    const dates = Array.from({ length: 7 }, (_, index) => addDays(start, index));
    const { available, target } = gymCadence(model.profile, stats, start);
    const edits = dates.filter(date => model.overrides[date] && !model.overrides[date].rest);
    const regular = available.map(day => dates[day]).filter(date => !model.overrides[date]);
    return [...edits, ...regular.slice(0, Math.max(0, target - edits.length))];
  };
  const period = (start, end) => {
    const sessions = model.sessions.filter(({ data }) => data.date >= start && data.date < end && data.date <= today && (data.kind === 'gym' || data.endedAt));
    const groups = [];
    for (let first = monday(start); first < end; first = addDays(first, 7)) {
      const last = addDays(first, 6);
      const from = first < start ? start : first;
      const to = last >= end ? addDays(end, -1) : last;
      const visits = [...stats.visited].filter(date => date >= from && date <= to && date <= today);
      const target = referenceDates(first).filter(date => date >= from && date <= to).length;
      const activities = sessions.filter(({ data }) => data.date >= from && data.date <= to);
      groups.push({ from, to, done: visits.length, target, sessions: activities });
    }
    return {
      done: groups.reduce((total, group) => total + group.done, 0),
      target: groups.reduce((total, group) => total + group.target, 0),
      runs: sessions.filter(({ data }) => data.kind === 'cardio' && data.mode === 'run').length,
      km: sessions.reduce((total, { data }) => total + (data.kind === 'cardio' && data.mode === 'run' ? data.distance || 0 : 0), 0),
      groups,
    };
  };
  return { week: period(week, addDays(week, 7)), month: period(month, nextMonth) };
}

export function cardioLabel(mode) { return CARDIO[mode] ?? CARDIO.other; }

export function athleticLabel(focus) { return ATHLETIC[focus] ?? ATHLETIC.strength; }
