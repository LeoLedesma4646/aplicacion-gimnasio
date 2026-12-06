import { ATHLETIC, CARDIO, EQUIPMENT, EXERCISES, GOALS, MUSCLES } from './catalog.mjs';

export const DEFAULT_PROFILE = {
  goal: 'muscle', days: [0, 2, 4], minutes: 55, units: 'kg', adapt: true,
  equipment: Object.keys(EQUIPMENT), priorities: [], cardio: 'run', athletic: 'strength', overrides: null,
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
  return new Intl.DateTimeFormat('es-PE', options).format(fromDate(key));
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
  };
}

export function activeSession(model) { return model.sessions.find(session => !session.data.endedAt); }

export function sessionSets(model, id) { return model.series.filter(set => set.data.sessionId === id); }

export function attendance(model) {
  const completedGymSessions = new Set(model.series.map(set => set.data.sessionId));
  return new Set(model.sessions.filter(({ id, data }) => (
    data.kind === 'gym' && completedGymSessions.has(id)
    || data.kind === 'cardio' && data.inGym && data.endedAt && data.minutes > 0
  )).map(({ data }) => data.date));
}

export function weeklyStats(model, today) {
  const visited = attendance(model);
  const start = monday(today);
  const current = [...visited].filter(date => date >= start && date < addDays(start, 7));
  const oldest = [...visited].sort()[0];
  const completeWeeks = Array.from({ length: 4 }, (_, index) => addDays(start, -7 * (index + 1)))
    .filter(week => oldest && week >= monday(oldest));
  const counts = completeWeeks.map(week => [...visited].filter(date => date >= week && date < addDays(week, 7)).length)
    .sort((a, b) => a - b);
  const midpoint = Math.floor(counts.length / 2);
  const median = counts.length % 2 ? counts[midpoint] : (counts[midpoint - 1] + counts[midpoint]) / 2;
  const habitual = counts.length >= 2 ? Math.round(median) : null;
  return { visited, current, habitual, desired: model.profile.days.length };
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

function plannedExercises(profile, weeklyWork, recentWork) {
  const goal = GOALS[profile.goal];
  const limit = Math.max(2, Math.min(5, Math.floor(profile.minutes / (goal.sets === 2 ? 9 : 11))));
  const remaining = Object.values(EXERCISES).filter(exercise => profile.equipment.includes(exercise.equipment));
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

export function suggestSession(model, date, work, position = 0, extra = false) {
  const goal = GOALS[model.profile.goal];
  const recent = muscleWork(model, addDays(date, -2), addDays(date, -1));
  const exerciseIds = plannedExercises(model.profile, work, recent);
  const primary = [...new Set(exerciseIds.flatMap(id => EXERCISES[id].primary))];
  const priority = primary.filter(muscle => model.profile.priorities.includes(muscle));
  const focus = (priority.length ? priority : primary).slice(0, 2).map(id => MUSCLES[id]);
  const cardio = goal.cardio && (position % 2 === 0 || model.profile.goal === 'hybrid')
    ? { mode: model.profile.cardio, minutes: goal.cardio } : null;
  const title = focus.length ? focus.join(' y ') : 'Entrenamiento de fuerza';
  const reason = priority.length ? 'El plan da espacio a tus grupos prioritarios.'
    : extra ? 'Sesión extra ajustada al trabajo que ya registraste.' : 'El plan reparte los grupos según tus series registradas y los días disponibles.';
  return { date, title, reason, exerciseIds, cardio, rest: false };
}

export function buildPlan(model, today = dateKey()) {
  const stats = weeklyStats(model, today);
  const first = monday(today);
  const plan = [];
  for (let weekIndex = 0; weekIndex < 2; weekIndex++) {
    const start = addDays(first, 7 * weekIndex);
    const end = addDays(start, 6);
    const override = model.profile.overrides;
    const explicit = override?.start === start;
    const available = explicit ? override.days : model.profile.days;
    const target = !explicit && model.profile.adapt && stats.habitual !== null
      ? Math.max(1, Math.min(available.length, stats.habitual)) : available.length;
    const visits = [...stats.visited].filter(date => date >= start && date <= end);
    const work = muscleWork(model, start, end);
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
      const session = saved ? { ...saved, cardio: saved.cardio ?? null, reason: 'Sesión ajustada por ti.' } : suggestSession(model, date, work, scheduledBefore);
      plan.push({ ...session, status: 'scheduled' });
      for (const id of session.exerciseIds) {
        for (const muscle of EXERCISES[id].primary) work[muscle] = { ...work[muscle], direct: (work[muscle]?.direct ?? 0) + GOALS[model.profile.goal].sets };
      }
    }
  }
  return { plan, stats };
}

export function cardioLabel(mode) { return CARDIO[mode] ?? CARDIO.other; }

export function athleticLabel(focus) { return ATHLETIC[focus] ?? ATHLETIC.strength; }
